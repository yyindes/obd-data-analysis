async function check() {
    const endpoints = [
        'http://localhost:3001/api/website/banners',
        'http://localhost:3001/api/website/news',
        'http://localhost:3001/api/website/disclosures'
    ];

    for (const url of endpoints) {
        try {
            const res = await fetch(url);
            if (!res.ok) {
                console.log(`❌ ${url} failed: ${res.status}`);
                continue;
            }
            const data = await res.json();
            // Handle news format { data: [], total: ... }
            const count = Array.isArray(data) ? data.length : (data.data ? data.data.length : 'unknown');
            console.log(`✅ ${url.split('/').pop()}: ${count} items`);
            if (count === 0 && Array.isArray(data)) console.log('   (Empty array)');
            if (count > 0) {
                const item = Array.isArray(data) ? data[0] : data.data[0];
                console.log(`   Sample: ${item.title || item.id}`);
            }
        } catch (e) {
            console.log(`❌ ${url} error: ${e.message}`);
        }
    }
}

check();
