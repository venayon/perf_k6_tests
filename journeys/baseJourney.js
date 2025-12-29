export class BaseJourney {
    constructor(name, clients, dataProvider) {
        this.name = name;
        this.clients = clients;
        this.dataProvider = dataProvider;
        this.context = {};
    }

    execute(vuIndex) {
        throw new Error('execute() must be implemented');
    }

    _setContext(key, value) {
        this.context[key] = value;
    }

    _getContext(key) {
        return this.context[key];
    }
}