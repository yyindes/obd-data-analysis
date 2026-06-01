const EventEmitter = require('events');

class EventBus extends EventEmitter {
    constructor() {
        super();
        this.setMaxListeners(20);
    }

    publish(event, data) {
        this.emit(event, data);
    }
}

const eventBus = new EventBus();

module.exports = eventBus;
