// Standalone verification script
async function verifyEndpoint() {
    console.log('Verifying /api/test-source endpoint...');

    try {
        const fileName = 'LoginTest.spec.ts';
        const url = `http://localhost:3002/api/test-source?fileName=${encodeURIComponent(fileName)}`;

        console.log(`Fetching: ${url}`);
        const response = await fetch(url);

        if (!response.ok) {
            console.error(`HTTP Error: ${response.status} ${response.statusText}`);
            try {
                const text = await response.text();
                console.error('Response:', text);
            } catch (e) {
                console.error('Could not read response text');
            }
            return;
        }

        const data = await response.json();
        console.log('Success:', data.success);

        if (data.content && data.content.includes("test('should login successfully")) {
            console.log('✅ Content verification PASSED');
            console.log('Preview:', data.content.substring(0, 100) + '...');
        } else {
            console.error('❌ Content verification FAILED');
            console.log('Received content:', data.content);
        }

    } catch (error) {
        console.error('Fetch error:', error);
    }
}

verifyEndpoint();
