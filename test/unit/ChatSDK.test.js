const ChatSDK = require('../../src/ChatSDK');
const MockWebSocket = require('mock-socket').WebSocket;
const nock = require('nock');

describe('ChatSDK', () => {
    let chatSDK;
    let mockWebSocket;

    beforeEach(() => {
        mockWebSocket = new MockWebSocket('ws://localhost');
        chatSDK = new ChatSDK('ws://localhost', 'userToken');
        chatSDK.ws = mockWebSocket;
    });

    afterEach(() => {
        mockWebSocket.close();
    });

    test('sendMessage should send a message via WebSocket', () => {
        const recipientId = 'recipientId';
        const message = 'Hello, world!';

        const sendSpy = jest.spyOn(mockWebSocket, 'send');
        chatSDK.sendMessage(recipientId, message);

        expect(sendSpy).toHaveBeenCalledWith(
            JSON.stringify({
                type: 'direct',
                recipientId,
                message,
            })
        );
    });
});

class CustomMockWebSocket {
    constructor(url) {
        this.url = url;
        this.listeners = {};
        this.sentMessages = [];
        this.isOpen = true;
    }

    addEventListener(type, handler) {
        if (!this.listeners[type]) {
            this.listeners[type] = [];
        }
        this.listeners[type].push(handler);
    }

    removeAllListeners() {
        this.listeners = {};
    }

    resetState() {
        this.sentMessages = [];
        this.isOpen = true;
    }

    send(message) {
        if (!this.isOpen) {
            throw new Error('Cannot send message. The connection is closed.')
        }
        this.sentMessages.push(message);
    }

    close() {
        this.isOpen = false;
    }

    triggerEvent(type, ...args) {
        if (this.listeners[type]) {
            this.listeners[type].forEach((handler) => handler(...args));
        }
    }
}

describe('ChatSDK', () => {
    let chatSDK;
    let customMockWebSocket;

    beforeEach(() => {
        customMockWebSocket = new CustomMockWebSocket('ws://localhost');
        chatSDK = new ChatSDK('ws://localhost', 'userToken');
        chatSDK.ws = customMockWebSocket;
    });

    afterEach(() => {
        customMockWebSocket.removeAllListeners();
        customMockWebSocket.resetState();
    });

    test('connect should initialize WebSocket with provided apiUrl and forward events', () => {
        const apiUrl = 'ws://localhost';
        const openHandler = jest.fn();
        const messageHandler = jest.fn();
        const closeHandler = jest.fn();
        const errorHandler = jest.fn();

        chatSDK.ws.addEventListener('open', openHandler);
        chatSDK.ws.addEventListener('message', messageHandler);
        chatSDK.ws.addEventListener('close', closeHandler);
        chatSDK.ws.addEventListener('error', errorHandler);

        chatSDK.connect();

        customMockWebSocket.triggerEvent('open');
        customMockWebSocket.triggerEvent('message', 'message data');
        customMockWebSocket.triggerEvent('close', 1000, 'connection closed');
        customMockWebSocket.triggerEvent('error', new Error('connection error'));

        expect(chatSDK.ws.url).toBe(apiUrl);
        expect(openHandler).toHaveBeenCalled();
        expect(messageHandler).toHaveBeenCalledWith('message data');
        expect(closeHandler).toHaveBeenCalledWith(1000, 'connection closed');
        expect(errorHandler).toHaveBeenCalledWith(new Error('connection error'));
    });

    test('disconnect should close the WebSocket connection', () => {
        const closeSpy = jest.spyOn(customMockWebSocket, 'close');

        chatSDK.disconnect();

        expect(closeSpy).toHaveBeenCalled();

        expect(customMockWebSocket.isOpen).toBe(false);
    });

    test('sendMessage should send a message via WebSocket', () => {
        const recipientId = 'recipientId';
        const message = 'Hello, world!';

        chatSDK.sendMessage(recipientId, message);

        expect(customMockWebSocket.sentMessages.length).toBe(1);
        expect(customMockWebSocket.sentMessages[0]).toEqual(
            JSON.stringify({
                type: 'direct',
                recipientId,
                message,
            })
        );
    });

    test('off should remove a previously added event listener', () => {
        const messageHandler = jest.fn();

        chatSDK.on('message', messageHandler);
        chatSDK.off('message', messageHandler);

        customMockWebSocket.triggerEvent('message', 'test message');

        expect(messageHandler).not.toHaveBeenCalled();
    });

    test('sendGroupMessage should send a group message via WebSocket', () => {
        const groupId = 'groupId';
        const message = 'Hello, group!';

        chatSDK.sendGroupMessage(groupId, message);

        expect(customMockWebSocket.sentMessages.length).toBe(1);
        expect(customMockWebSocket.sentMessages[0]).toEqual(
            JSON.stringify({
                type: 'group',
                groupId,
                message,
            })
        );
    });

    test('joinGroup should send a group join message via WebSocket', () => {
        const groupId = 'groupId';

        chatSDK.joinGroup(groupId);

        expect(customMockWebSocket.sentMessages.length).toBe(1);
        expect(customMockWebSocket.sentMessages[0]).toEqual(
            JSON.stringify({
                type: 'join-group',
                groupId,
            })
        );
    });

    test('leaveGroup should send a group leave message via WebSocket', () => {
        const groupId = 'groupId';

        chatSDK.leaveGroup(groupId);

        expect(customMockWebSocket.sentMessages.length).toBe(1);
        expect(customMockWebSocket.sentMessages[0]).toEqual(
            JSON.stringify({
                type: 'leave-group',
                groupId,
            })
        );
    });

    test('sendEmojiMessage should send an emoji message via WebSocket', () => {
        const recipientId = 'recipientId';
        const emoji = '😀';

        chatSDK.sendEmojiMessage(recipientId, emoji);

        expect(customMockWebSocket.sentMessages.length).toBe(1);
        expect(customMockWebSocket.sentMessages[0]).toEqual(
            JSON.stringify({
                type: 'emoji',
                recipientId,
                emoji,
            })
        );
    });

    test('sendFileMessage should send a file message via WebSocket', () => {
        const recipientId = 'recipientId';
        const file = 'file.txt';

        chatSDK.sendFileMessage(recipientId, file);

        expect(customMockWebSocket.sentMessages.length).toBe(1);
        expect(customMockWebSocket.sentMessages[0]).toEqual(
            JSON.stringify({
                type: 'file',
                recipientId,
                file,
            })
        );
    });

    test('addLeadRoutingRule should add a new lead routing rule', () => {

        const rule = {
            condition: message => message.includes('support'),
            recipientId: 'supportTeamId',
        };

        chatSDK.addLeadRoutingRule(rule);

        expect(chatSDK.leadRoutingRules.length).toBe(1);
        expect(chatSDK.leadRoutingRules[0]).toBe(rule);
    });

    test('sets the fallback function when given a valid function', () => {
        const fallbackFunction = jest.fn();

        expect(() => {
            chatSDK.setFallbackFunction(fallbackFunction);
        }).not.toThrow();

        expect(chatSDK.fallbackFunction).toBe(fallbackFunction);
    });

    test('throws an error when given a non-function', () => {
        expect(() => {
            chatSDK.setFallbackFunction('not a function');
        }).toThrowError('Fallback function must be a function.');
    });

    test('returns the recipientId from the first matching rule', () => {
        const rule1 = { condition: message => message.includes('support'), recipientId: 'supportTeamId' };
        const rule2 = { condition: message => message.includes('buying'), recipientId: 'salesTeamId' };

        chatSDK.addLeadRoutingRule(rule1);
        chatSDK.addLeadRoutingRule(rule2);

        expect(chatSDK.determineRecipient('I need support with your product')).toBe('supportTeamId');
        expect(chatSDK.determineRecipient('I am interested in buying your product')).toBe('salesTeamId');
    });

    test('uses the fallback function when no rules match', () => {
        const fallbackFunction = jest.fn().mockReturnValue('fallbackRecipientId');
        chatSDK.setFallbackFunction(fallbackFunction);

        expect(chatSDK.determineRecipient('This message does not match any rules')).toBe('fallbackRecipientId');
        expect(fallbackFunction).toHaveBeenCalled();
    });

    test('startConversation adds a new conversation to the conversations map and marks new users as returning users', () => {
        const chatSDK = new ChatSDK('apiUrl', 'userToken');
        const conversationId = '123';
        const recipientId = 'recipientId';
        const userId = 'userId';

        chatSDK.startConversation(conversationId, recipientId, userId);

        expect(chatSDK.conversations.has(conversationId)).toBe(true);
        expect(chatSDK.conversations.get(conversationId)).toEqual({ recipientId, userId });
        expect(chatSDK.returningUsers.has(userId)).toBe(true);
    });

    test('startConversation does not add existing users to returningUsers set', () => {
        const chatSDK = new ChatSDK('apiUrl', 'userToken');
        const conversationId = '123';
        const recipientId = 'recipientId';
        const userId = 'userId';

        chatSDK.startConversation(conversationId, recipientId, userId);

        chatSDK.returningUsers.clear();

        chatSDK.startConversation(conversationId, recipientId, userId);

        expect(chatSDK.returningUsers.has(userId)).toBe(false);
    });

    test('endConversation removes the conversation from the conversations map and updates user sets correctly', () => {
        const chatSDK = new ChatSDK('apiUrl', 'userToken');
        const conversationId = '123';
        const recipientId = 'recipientId';
        const userId = 'userId';

        chatSDK.startConversation(conversationId, recipientId, userId);

        expect(chatSDK.returningUsers.has(userId)).toBe(true);
        expect(chatSDK.pastUsers.has(userId)).toBe(true);

        chatSDK.endConversation(conversationId);

        expect(chatSDK.conversations.has(conversationId)).toBe(false);

        expect(chatSDK.returningUsers.has(userId)).toBe(false);
        expect(chatSDK.pastUsers.has(userId)).toBe(true);
    });

    test('processNewMessage should send the message to the appropriate recipient based on the lead routing rules', () => {
        const rule1 = {
            condition: message => message.includes('support'),
            recipientId: 'supportTeamId',
        };
        const rule2 = {
            condition: message => message.includes('buying'),
            recipientId: 'salesTeamId',
        };
        chatSDK.addLeadRoutingRule(rule1);
        chatSDK.addLeadRoutingRule(rule2);

        const sendMessageSpy = jest.spyOn(chatSDK, 'sendMessage');

        const message1 = 'I need support with your product';
        const userId1 = 'user1';
        const conversationId1 = 'conversation1';
        chatSDK.processNewMessage(conversationId1, message1, userId1);
        expect(sendMessageSpy).toHaveBeenCalledWith(rule1.recipientId, message1);

        sendMessageSpy.mockClear();

        const message2 = 'I am interested in buying your product';
        const userId2 = 'user2';
        const conversationId2 = 'conversation2';
        chatSDK.processNewMessage(conversationId2, message2, userId2);
        expect(sendMessageSpy).toHaveBeenCalledWith(rule2.recipientId, message2);
    });

    describe('ChatSDK httpPost method', () => {
        it('should make a POST request and return the response data', async () => {
            nock('http://localhost:3001')
                .post('/v1/messages', { test: 'test' })
                .reply(200, { success: true, data: { message: 'Received your POST request.' } });

            const chatSDK = new ChatSDK('http://localhost:3001', 'userToken');

            const response = await chatSDK.httpPost('/v1/messages', { test: 'test' });

            expect(response).toEqual({ message: 'Received your POST request.' });
        });
    });
});

describe('ChatSDK', () => {
    let chatSDK;
    let customMockWebSocket;

    beforeEach(() => {
        customMockWebSocket = new CustomMockWebSocket();
        chatSDK = new ChatSDK('ws://localhost', 'userToken');
        chatSDK.ws = customMockWebSocket;
    });

    afterEach(() => {
        customMockWebSocket.removeAllListeners();
        customMockWebSocket.resetState();
    });

    test('startThread should create a new thread with the provided threadId and recipientIds', async () => {
        const threadId = 'threadId';
        const recipientIds = ['recipient1', 'recipient2'];

        await chatSDK.startThread(threadId, recipientIds);

        expect(chatSDK.threads.has(threadId)).toBeTruthy();

        const thread = chatSDK.threads.get(threadId);

        expect(thread).toEqual({
            parentId: null,
            participants: recipientIds,
            messages: []
        });
    });

    test('sendMessageToThread should add a message to the specified thread', async () => {
        const threadId = 'threadId';
        const message = 'Hello, thread!';
        const recipientIds = ['recipient1', 'recipient2'];

        await chatSDK.startThread(threadId, recipientIds);

        await chatSDK.sendMessageToThread(threadId, message, recipientIds);

        const thread = chatSDK.threads.get(threadId);

        expect(thread.messages.length).toBe(1);
        expect(thread.messages[0]).toEqual({
            message: message,
            recipients: recipientIds
        });
    });

    test('endThread should remove the specified thread', async () => {
        const threadId = 'threadId';
        const recipientIds = ['recipient1', 'recipient2'];

        await chatSDK.startThread(threadId, recipientIds);

        await chatSDK.endThread(threadId);

        expect(chatSDK.threads.has(threadId)).toBeFalsy();
    });

    test('startThread should create a new thread with the provided threadId, parentId and recipientIds', async () => {
        const threadId = 'threadId';
        const parentId = 'parentId';
        const recipientIds = ['recipient1', 'recipient2'];

        await chatSDK.startThread(parentId, recipientIds);

        await chatSDK.startThread(threadId, recipientIds, parentId);

        expect(chatSDK.threads.has(threadId)).toBeTruthy();

        const thread = chatSDK.threads.get(threadId);

        expect(thread).toEqual({
            parentId: parentId,
            participants: recipientIds,
            messages: []
        });
    });

    test('startThread should throw an error if parentId does not exist', async () => {
        const threadId = 'threadId';
        const parentId = 'nonExistingParentId';
        const recipientIds = ['recipient1', 'recipient2'];

        try {
            await chatSDK.startThread(threadId, recipientIds, parentId)
        } catch (error) {
            expect(error.message).toBe(`Parent thread with ID ${parentId} does not exist.`);
        }
    });

    test('tagMessage should tag a message and send via WebSocket', () => {
        const mockMessageId = 'message123';
        const mockMessage = {
            content: 'Hello',
            tags: []
        };
        chatSDK.globalMessages = new Map([[mockMessageId, mockMessage]]);
        chatSDK.validTags = ['billing', 'lead', 'sales', 'schedule', 'user'];

        const tagsToApply = ['schedule', 'lead'];

        const sendSpy = jest.spyOn(customMockWebSocket, 'send');

        chatSDK.tagMessage(mockMessageId, tagsToApply);

        expect(sendSpy).toHaveBeenCalledWith(
            JSON.stringify({
                type: 'message-tagged',
                messageId: mockMessageId,
                tags: tagsToApply
            })
        );

        expect(chatSDK.globalMessages.get(mockMessageId).tags).toEqual(tagsToApply);
    });

    test('tagMessage should throw an error for invalid messageId', () => {
        expect(() => {
            chatSDK.tagMessage('nonExistentMessageId', ['service']);
        }).toThrowError('Message with ID nonExistentMessageId does not exist.');
    });

    test('tagMessage should throw an error for invalid tags', () => {
        const mockMessageId = 'message123';
        chatSDK.globalMessages = new Map([[mockMessageId, { content: 'Hello' }]]);
        chatSDK.validTags = ['billing', 'lead', 'sales', 'schedule', 'user'];

        expect(() => {
            chatSDK.tagMessage(mockMessageId, ['notAValidTag']);
        }).toThrowError('Invalid tag: notAValidTag');
    });

    test('manageRole should update user role, emit an event, and send via WebSocket', () => {
        const mockUserId = 'user123';
        const mockUser = {
            name: 'John Doe',
            role: 'sales'
        };
        chatSDK.users = new Map([[mockUserId, mockUser]]);
        chatSDK.validRoles = ['admin', 'sales', 'support'];

        const newRole = 'admin';

        const sendSpy = jest.spyOn(customMockWebSocket, 'send');
        const emitSpy = jest.spyOn(chatSDK.events, 'emit');

        chatSDK.manageRole(mockUserId, newRole);

        expect(sendSpy).toHaveBeenCalledWith(
            JSON.stringify({
                type: 'role-managed',
                userId: mockUserId,
                role: newRole
            })
        );

        expect(emitSpy).toHaveBeenCalledWith('role-managed', { userId: mockUserId, role: newRole });

        expect(chatSDK.users.get(mockUserId).role).toEqual(newRole);
    });

    test('manageRole should throw an error for nonexistent userId', () => {
        const mockUserId = 'user123';
        chatSDK.users = new Map();

        expect(() => {
            chatSDK.manageRole(mockUserId, 'admin');
        }).toThrowError('User with ID user123 does not exist.');
    });

    test('manageRole should throw an error for invalid role', () => {
        const mockUserId = 'user123';
        chatSDK.users = new Map([[mockUserId, { name: 'John Doe', role: 'sales' }]]);
        chatSDK.validRoles = ['admin', 'sales', 'support'];

        expect(() => {
            chatSDK.manageRole(mockUserId, 'notAValidRole');
        }).toThrowError('Invalid role: notAValidRole');
    });

    test('onRoleManaged should register a listener that gets triggered on role-managed event', () => {
        const listener = jest.fn();

        chatSDK.onRoleManaged(listener);

        chatSDK.events.emit('role-managed', {
            userId: 'user123',
            role: 'admin'
        });

        expect(listener).toHaveBeenCalledWith({
            userId: 'user123',
            role: 'admin'
        });
    });

    test('assignRoles should assign roles to a user, emit an event, and send via WebSocket', () => {
        const mockUserId = 'user123';
        chatSDK.users = new Map([[mockUserId, { name: 'John Doe' }]]);
        const rolesToAssign = ['marketing', 'service'];

        const sendSpy = jest.spyOn(chatSDK.ws, 'send');
        const emitSpy = jest.spyOn(chatSDK.events, 'emit');

        chatSDK.assignRoles(mockUserId, rolesToAssign);

        expect(chatSDK.roles.get(mockUserId)).toEqual(rolesToAssign);
        expect(sendSpy).toHaveBeenCalledWith(
            JSON.stringify({
                type: 'assign-roles',
                userId: mockUserId,
                roles: rolesToAssign
            })
        );
        expect(emitSpy).toHaveBeenCalledWith('assign-roles', {
            userId: mockUserId,
            roles: rolesToAssign
        });
    });

    test('assignRoles should throw an error for nonexistent userId', () => {
        expect(() => {
            chatSDK.assignRoles('nonexistentUserId', ['sales']);
        }).toThrowError('User with ID nonexistentUserId does not exist.');
    });

    test('userHasRole should return true if a user has the specified role', () => {
        const mockUserId = 'user123';
        const mockRoles = ['marketing', 'service'];
        chatSDK.roles = new Map([[mockUserId, mockRoles]]);

        const result = chatSDK.userHasRole(mockUserId, 'marketing');
        expect(result).toBe(true);
    });

    test('userHasRole should return false if a user does not have the specified role', () => {
        const mockUserId = 'user123';
        const mockRoles = ['marketing', 'service'];
        chatSDK.roles = new Map([[mockUserId, mockRoles]]);

        const result = chatSDK.userHasRole(mockUserId, 'sales');
        expect(result).toBe(false);
    });

    test('userHasRole should return false if a user has no roles', () => {
        const mockUserId = 'user123';
        chatSDK.roles = new Map();

        const result = chatSDK.userHasRole(mockUserId, 'marketing');
        expect(result).toBe(false);
    });


    test('sendTypingStatus sends a typing event when isTyping is true', () => {
        chatSDK.sendTypingStatus('recipient123', true);

        expect(customMockWebSocket.sentMessages.length).toBe(1);
        expect(customMockWebSocket.sentMessages[0]).toEqual(
            JSON.stringify({
                type: 'typing',
                recipientId: 'recipient123',
            })
        );
    });

    test('sendTypingStatus sends a stopped_typing event when isTyping is false', () => {
        chatSDK.sendTypingStatus('recipient123', false);

        expect(customMockWebSocket.sentMessages.length).toBe(1);
        expect(customMockWebSocket.sentMessages[0]).toEqual(
            JSON.stringify({
                type: 'stopped_typing',
                recipientId: 'recipient123',
            })
        );
    });

    test('onTyping adds a listener for typing events', () => {
        const mockListener = jest.fn();
        chatSDK.onTyping(mockListener);

        customMockWebSocket.triggerEvent('typing', { data: 'mockData' });

        expect(mockListener).toHaveBeenCalledWith({ data: 'mockData' });
    });

    test('onStoppedTyping adds a listener for stopped_typing events', () => {
        const mockListener = jest.fn();
        chatSDK.onStoppedTyping(mockListener);

        customMockWebSocket.triggerEvent('stopped_typing', { data: 'mockData' });

        expect(mockListener).toHaveBeenCalledWith({ data: 'mockData' });
    });
});
