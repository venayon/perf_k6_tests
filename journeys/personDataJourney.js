import {BaseJourney} from "./baseJourney.js";
import {sleep} from 'k6';

export class PersonDataJourney extends BaseJourney {
    execute(vuIndex, iteration) {
        const person = this.dataProvider.getData(vuIndex);
        const regRes = this.clients.person.post('/persons', person);
        let person_id = regRes.json('person_id');
        this._setContext('person_id', person_id);
        console.log(`PersonDataJourney :::  ${vuIndex}, Iteration ${iteration} ::: Created ${person_id}`);
        sleep(1);

        if (person_id) {
            this.clients.person.get(`/profile/${this._getContext('person_id')}`);
        }

    }
}