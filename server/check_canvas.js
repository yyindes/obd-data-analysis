try {
    const canvas = require('canvas');
    console.log('Canvas exports keys:', Object.keys(canvas));
    console.log('Path2D:', canvas.Path2D);
    console.log('typeof Path2D:', typeof canvas.Path2D);

    if (canvas.Path2D) {
        try {
            const p = new canvas.Path2D();
            console.log('new Path2D() success');
        } catch (e) {
            console.error('new Path2D() failed:', e.message);
        }
    }
} catch (e) {
    console.error('Require canvas failed:', e.message);
}
