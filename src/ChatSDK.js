const EventEmitter = require('./utils/EventEmitter');

let WebSocket;
if (typeof window !== 'undefined') {
    // Browser environment
    WebSocket = window.WebSocket;
} else if (typeof module !== 'undefined' && module.exports) {
    // Node.js environment
    WebSocket = require('ws');
}

function ChatSDK(apiUrl, userToken) {
    this.apiUrl = apiUrl;
    this.userToken = userToken;
    this.ws = null;
    this.events = EventEmitter();
    this.leadRoutingRules = [];
    this.conversations = new Map();
    this.returningUsers = new Set();
    this.pastUsers = new Set();
    this.fallbackFunction = this.defaultFallbackFunction;
    this.threads = new Map();
    this.globalMessages = new Map();
    this.users = new Map();
    this.validTags = ['billing', 'lead', 'marketing', 'sales', 'schedule', 'service', 'support', 'user'];
    this.validRoles = ['admin', 'billing', 'lead', 'marketing', 'sales', 'schedule', 'service', 'support'];
    this.roles = new Map();
}

ChatSDK.prototype.connect = function () {
    return new Promise((resolve, reject) => {
        if (!this.ws) {
            this.ws = new WebSocket(this.apiUrl);
        }

        this.ws.onopen = () => {
            this.forwardEvents(this.ws, this.events, ['open', 'message', 'close', 'error']);
            resolve();
        };
        this.ws.onerror = error => {
            reject(error);
        };
    });
};

ChatSDK.prototype.disconnect = function () {
    if (this.ws) {
        this.ws.close();
    }
};

ChatSDK.prototype.sendMessage = function (recipientId, message) {
    if (this.ws) {
        this.ws.send(
            JSON.stringify({
                type: 'direct',
                recipientId,
                message,
            })
        );
    }
};

ChatSDK.prototype.sendGroupMessage = function (groupId, message) {
    if (this.ws) {
        this.ws.send(
            JSON.stringify({
                type: 'group',
                groupId,
                message,
            })
        );
    }
};

ChatSDK.prototype.joinGroup = function (groupId) {
    if (this.ws) {
        this.ws.send(
            JSON.stringify({
                type: 'join-group',
                groupId,
            })
        );
    }
};

ChatSDK.prototype.leaveGroup = function (groupId) {
    if (this.ws) {
        this.ws.send(
            JSON.stringify({
                type: 'leave-group',
                groupId,
            })
        );
    }
};

ChatSDK.prototype.sendEmojiMessage = function (recipientId, emoji) {
    if (this.ws) {
        this.ws.send(
            JSON.stringify({
                type: 'emoji',
                recipientId,
                emoji,
            })
        );
    }
};

ChatSDK.prototype.sendFileMessage = function (recipientId, file) {
    if (this.ws) {
        this.ws.send(
            JSON.stringify({
                type: 'file',
                recipientId,
                file, // Note: Upload separately, and send a URL or fileId here
            })
        );
    }
};

ChatSDK.prototype.addLeadRoutingRule = function (rule) {
    this.leadRoutingRules.push(rule);
};

// Define a default fallback function
ChatSDK.prototype.defaultFallbackFunction = function () {
    // Return a default recipient ID
    return 'fallbackRecipientId';
};

// Allow the fallback function to be overridden
ChatSDK.prototype.setFallbackFunction = function (fn) {
    if (typeof fn === 'function') {
        this.fallbackFunction = fn;
    } else {
        throw new Error('Fallback function must be a function.');
    }
};

// Determine the appropriate recipient based on the lead routing rules
ChatSDK.prototype.determineRecipient = function (message) {
    for (let rule of this.leadRoutingRules) {
        if (rule.condition(message)) {
            return rule.recipientId;
        }
    }

    // If no rules match, use the fallback function to get the recipient ID
    return this.fallbackFunction();
};

ChatSDK.prototype.startConversation = function (conversationId, recipientId, userId) {
    this.conversations.set(conversationId, { recipientId, userId });

    // If the user is a returning user, adjust the recipient accordingly
    if (this.returningUsers.has(userId)) {
        // Use logic to adjust the recipient for returning users
    } else {
        // Check if the user was part of a conversation before
        if (!this.pastUsers.has(userId)) {
            this.returningUsers.add(userId);
        }
    }

    this.pastUsers.add(userId);
};

ChatSDK.prototype.endConversation = function (conversationId) {
    const conversation = this.conversations.get(conversationId);

    if (conversation) {
        this.returningUsers.delete(conversation.userId);
    }

    this.conversations.delete(conversationId);
};

// Process a new message for intelligent lead routing
ChatSDK.prototype.processNewMessage = function (conversationId, message, userId) {
    // If the conversation is already ongoing, send the message directly
    if (this.conversations.has(conversationId)) {
        this.sendMessage(this.conversations.get(conversationId).recipientId, message);
        return;
    }

    // Otherwise, process the message according to the lead routing rules
    let recipientId = this.determineRecipient(message);

    // Start the conversation after determining the recipientId
    this.startConversation(conversationId, recipientId, userId);

    this.sendMessage(recipientId, message);
};

ChatSDK.prototype.sendMessageToThread = function (threadId, message, recipientIds) {
    if (!threadId || !message || !Array.isArray(recipientIds)) {
        throw new Error('Invalid arguments. Please check your threadId, message, and recipientIds.');
    }

    let thread = this.threads.get(threadId);
    if (thread) {
        thread.messages.push({
            message: message,
            recipients: recipientIds
        });
    } else {
        throw new Error(`Thread with ID ${threadId} does not exist.`);
    }
};

ChatSDK.prototype.startThread = function (threadId, recipientIds, parentId = null) {
    if (!threadId || !Array.isArray(recipientIds)) {
        throw new Error('Invalid arguments. Please check your threadId and recipientIds.');
    }

    if (this.threads.has(threadId)) {
        throw new Error(`Thread with ID ${threadId} already exists.`);
    }

    if (parentId && !this.threads.has(parentId)) {
        throw new Error(`Parent thread with ID ${parentId} does not exist.`);
    }

    this.ws.send(
        JSON.stringify({
            type: 'start-thread',
            threadId,
            parentId,
            recipientIds,
        })
    );

    this.threads.set(threadId, {
        parentId: parentId,
        participants: recipientIds,
        messages: []
    });
};

ChatSDK.prototype.endThread = function (threadId) {
    if (!this.ws) {
        throw new Error('WebSocket is not connected');
    }

    if (!threadId || typeof threadId !== 'string') {
        throw new Error('Invalid thread ID provided');
    }

    if (!this.threads.has(threadId)) {
        throw new Error(`Thread with ID ${threadId} does not exist.`);
    }

    this.ws.send(
        JSON.stringify({
            type: 'end-thread',
            threadId,
        })
    );

    this.threads.delete(threadId);
};

ChatSDK.prototype.tagMessage = function (messageId, tags) {
    if (!this.globalMessages.has(messageId)) {
        throw new Error(`Message with ID ${messageId} does not exist.`);
    }

    // Check if each tag is valid
    tags.forEach(tag => {
        if (!this.validTags.includes(tag)) {
            throw new Error(`Invalid tag: ${tag}`);
        }
    });

    const message = this.globalMessages.get(messageId);

    // If message already has tags, merge the new ones with existing ones. Else, set the new tags
    if (message.tags) {
        tags.forEach(tag => {
            if (!message.tags.includes(tag)) {
                message.tags.push(tag);
            }
        });
    } else {
        message.tags = tags;
    }

    this.events.emit('message-tagged', {
        messageId,
        tags: message.tags
    });

    this.ws.send(JSON.stringify({
        type: 'message-tagged',
        messageId,
        tags: message.tags
    }));
};

ChatSDK.prototype.manageRole = function (userId, role) {
    if (!this.users.has(userId)) {
        throw new Error(`User with ID ${userId} does not exist.`);
    }

    if (!this.validRoles.includes(role)) {
        throw new Error(`Invalid role: ${role}`);
    }

    const user = this.users.get(userId);
    user.role = role; // Assume `role` is a string indicating the user's role

    this.events.emit('role-managed', {
        userId,
        role
    });

    this.ws.send(JSON.stringify({
        type: 'role-managed',
        userId,
        role
    }));
};

ChatSDK.prototype.onRoleManaged = function (listener) {
    this.events.on('role-managed', listener);
};

ChatSDK.prototype.assignRoles = function(userId, roles) {
    // roles should be an array of roles, like ['marketing', 'service', 'lead']

    if (!this.users.has(userId)) {
        throw new Error(`User with ID ${userId} does not exist.`);
    }

    this.roles.set(userId, roles);

    this.events.emit('assign-roles', {
        userId,
        roles
    });

    this.ws.send(JSON.stringify({
        type: 'assign-roles',
        userId,
        roles
    }));
};

ChatSDK.prototype.userHasRole = function(userId, role) {
    let userRoles = this.roles.get(userId);

    if (!userRoles) return false;

    return userRoles.includes(role);
};

ChatSDK.prototype.sendTypingStatus = function(recipientId, isTyping) {
    if (this.ws) {
        this.ws.send(
            JSON.stringify({
                type: isTyping ? 'typing' : 'stopped_typing',
                recipientId,
            })
        );
    }
};

ChatSDK.prototype.onTyping = function(listener) {
    this.ws.addEventListener('typing', listener);
};

ChatSDK.prototype.onStoppedTyping = function(listener) {
    this.ws.addEventListener('stopped_typing', listener);
};

ChatSDK.prototype.on = function (event, listener) {
    this.events.on(event, listener);
};

ChatSDK.prototype.off = function (event, listener) {
    this.events.off(event, listener);
};

ChatSDK.prototype.forwardEvents = function (source, sink, types) {
    types.forEach((type) => {
        if (typeof source.on === 'function') {
            source.on(type, (data) => {
                sink.emit(type, data);
            });
        } else {
            source.addEventListener(type, (data) => {
                sink.emit(type, data);
            });
        }
    });
};

ChatSDK.prototype.httpGet = async function (url) {
    const response = await fetch(url, {
        method: 'GET',
        headers: {
            'Authorization': `Bearer ${this.userToken}`,
            'Content-Type': 'application/json',
        },
    });

    if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
    }

    const jsonResponse = await response.json();

    if (!jsonResponse.success) {
        throw new Error(`Application error! code: ${jsonResponse.error.code}, message: ${jsonResponse.error.message}`);
    }

    return jsonResponse.data;
};

ChatSDK.prototype.httpPost = async function (url, data) {
    const fullUrl = this.apiUrl + url;
    const response = await fetch(fullUrl, {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${this.userToken}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(data)
    });

    if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
    }

    const jsonResponse = await response.json();

    if (!jsonResponse.success) {
        if (jsonResponse.error) {
            throw new Error(`Application error! code: ${jsonResponse.error.code}, message: ${jsonResponse.error.message}`);
        } else {
            throw new Error('Application error!');
        }
    }

    return jsonResponse.data;
};

if (typeof module !== 'undefined' && module.exports) {
    // Node.js/CommonJS
    module.exports = ChatSDK;
} else if (typeof define === 'function' && define.amd) {
    // AMD
    define(() => ChatSDK);
} else if (typeof window !== 'undefined') {
    // Browser
    window.ChatSDK = ChatSDK;
}

// ES6
export default ChatSDK;
