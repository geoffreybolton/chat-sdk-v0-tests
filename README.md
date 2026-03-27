# chat-sdk-v0-tests

Tests and bundling config for an early-stage `ChatSDK` module.

## Quick start

```bash
npm install
npm test
npm run build
```

## Files

- `src/ChatSDK.js` - `ChatSDK` implementation under test
- `src/utils/eventEmitter.js` - event emitter used by `ChatSDK`
- `test/unit/ChatSDK.test.js` - Jest unit tests for `ChatSDK`
- `webpack.config.js` - builds the UMD bundle in `dist/` (global name `ChatSDK`)
- `webpack.test.js` - build smoke test that runs webpack and generates `test.html`
- `test.html` - browser page that loads `dist/chat-sdk.js`
- `browser-ws.js` - browser `WebSocket` shim used during bundling
- `.babelrc`, `jest.config.js` - Babel and Jest setup

## What the tests cover

- WebSocket connect/disconnect and event listeners (`connect`, `disconnect`, `on`, `off`)
- Outbound message payloads (direct or group, join or leave, emoji, file, typing)
- Lead routing rules and fallback routing
- Conversation tracking (`conversations`, `returningUsers`, `pastUsers`)
- HTTP POST helper (`httpPost`) mocked with `nock`
- Threads and parent thread checks (`threads`, `startThread`, `sendMessageToThread`, `endThread`)
- Tagging and validation (`globalMessages`, `validTags`, `tagMessage`)
- Roles and events (`users`, `validRoles`, `manageRole`, `assignRoles`, `userHasRole`)
- Typing indicators (`sendTypingStatus`, `onTyping`, `onStoppedTyping`)

## License

MIT. See `LICENSE`.
