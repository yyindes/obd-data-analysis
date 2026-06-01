
const OpenClawBridge = require('./services/openClawBridge');
const { v4: uuidv4 } = require('uuid');

// Mock User with ID matching a real user potentially, or random
const mockUser = {
    id: 'e6377753-4813-41fa-96b2-65239a738099', // A valid UUID
    name: 'DebugUser',
    role: 'admin'
};

async function testRAG() {
    console.log('Initializing Bridge...');
    try {
        await OpenClawBridge.connect(); // Connects to ws://openclaw:18789

        // Wait for connection
        await new Promise(resolve => setTimeout(resolve, 2000));

        if (!OpenClawBridge.connected) {
            console.error('Bridge failed to connect.');
            process.exit(1);
        }

        const query = "报销政策是什么？";
        console.log(`Sending RAG Query: "${query}"`);

        const response = await OpenClawBridge.sendChat(mockUser, query);
        console.log('Agent Response:', response);

        // Disconnect
        setTimeout(() => process.exit(0), 1000);

    } catch (error) {
        console.error('Test failed:', error);
        process.exit(1);
    }
}

testRAG();
