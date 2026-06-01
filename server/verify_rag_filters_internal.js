require('dotenv').config();
const rag = require('./services/rag');

async function test() {
    console.log('--- Internal RAG Filter Test ---');

    // Test 1: Basic
    console.log('\n[Test 1] Basic Search (Report)');
    // Mock user_id 1 (Admin)
    const res1 = await rag.searchDocuments('report', 3, 1);
    console.log('Success:', res1.success);
    console.log('Count:', res1.data.length);
    if (res1.data.length > 0) console.log('Sample:', res1.data[0].title);

    // Test 2: Category Filter
    console.log('\n[Test 2] Category Filter (FakeCategory)');
    // Should return 0 results unless "FakeCategory" exists
    const res2 = await rag.searchDocuments('report', 3, 1, { category: 'FakeCategoryXYZ' });
    console.log('Success:', res2.success);
    console.log('Count:', res2.data.length); // Should be 0

    // Test 3: Date Filter
    console.log('\n[Test 3] Date Filter (last_week)');
    const res3 = await rag.searchDocuments('report', 3, 1, { date_range: 'last_week' });
    console.log('Success:', res3.success);
    console.log('Count:', res3.data.length);

    process.exit(0);
}

test().catch(console.error);
