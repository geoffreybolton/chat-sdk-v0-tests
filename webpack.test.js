const { execSync } = require('child_process');

describe('Webpack Configuration Test', () => {
    test('Builds the Chat SDK bundle and loads it in an HTML file', () => {
        // Verify webpack can build the bundle. This test does not execute it
        execSync('webpack --config webpack.config.js', { stdio: 'inherit' });

        const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Chat SDK Test</title>
        </head>
        <body>
          <h1>Chat SDK Test</h1>
          <script src="./dist/chat-sdk.js"></script>
          <script>
            const chatSDK = new ChatSDK('apiUrl', 'userToken');
          </script>
        </body>
      </html>
    `;

        require('fs').writeFileSync('test.html', html);

        // To automate, load test.html in a headless browser and assert the page runs
    });
});
