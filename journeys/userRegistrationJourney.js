import { sleep } from 'k6';
import { BaseJourney } from './baseJourney.js';

export class UserRegistrationJourney extends BaseJourney {
    execute(vuIndex) {
        const userData = this.dataProvider.getData(vuIndex);

        // Step 1: Register user
        const regRes = this.clients.auth.post('/register', {
            email: userData.email,
            password: userData.password,
            firstName: userData.firstName,
            lastName: userData.lastName
        });
        this._setContext('userId', regRes.json('userId'));
        sleep(0.5);

        // Step 2: Login
        const loginRes = this.clients.auth.post('/login', {
            email: userData.email,
            password: userData.password
        }, 200);
        const token = loginRes.json('token');
        this._setContext('token', token);

        // Set token for all clients
        Object.values(this.clients).forEach(client => client.setAuthToken(token));
        sleep(0.5);

        // Step 3: Get user profile
        this.clients.users.get(`/profile/${this._getContext('userId')}`);
        sleep(0.3);

        // Step 4: Update profile
        this.clients.users.post(`/profile/${this._getContext('userId')}`, {
            phone: '+1234567890',
            address: '123 Test St'
        }, 200);
        sleep(0.5);

        // Step 5: Create order
        const orderRes = this.clients.orders.post('/orders', {
            items: [{ id: 'item1', quantity: 2 }],
            totalAmount: 99.99
        });
        this._setContext('orderId', orderRes.json('orderId'));
        sleep(0.5);

        // Step 6: Get order details
        this.clients.orders.get(`/orders/${this._getContext('orderId')}`);
        sleep(0.3);

        // Step 7: Add payment method
        const paymentRes = this.clients.payment.post('/payment-methods', {
            cardNumber: userData.cardNumber,
            cvv: userData.cvv,
            expiryMonth: '12',
            expiryYear: '2025'
        });
        this._setContext('paymentMethodId', paymentRes.json('paymentMethodId'));
        sleep(0.5);

        // Step 8: Process payment
        this.clients.payment.post('/payments', {
            orderId: this._getContext('orderId'),
            paymentMethodId: this._getContext('paymentMethodId'),
            amount: 99.99
        });
        sleep(0.5);

        // Step 9: Get payment status
        this.clients.payment.get(`/payments/order/${this._getContext('orderId')}`);
        sleep(0.3);

        // Step 10: Update order status
        this.clients.orders.post(`/orders/${this._getContext('orderId')}/status`, {
            status: 'confirmed'
        }, 200);
        sleep(0.5);

        // Step 11: Get all user orders
        this.clients.orders.get(`/orders/user/${this._getContext('userId')}`);
        sleep(0.3);

        // Step 12: Cancel order
        this.clients.orders.post(`/orders/${this._getContext('orderId')}/cancel`, {}, 200);
        sleep(0.5);

        // Step 13: Delete payment method
        this.clients.payment.delete(`/payment-methods/${this._getContext('paymentMethodId')}`);
        sleep(0.3);

        // Step 14: Delete order
        this.clients.orders.delete(`/orders/${this._getContext('orderId')}`);
        sleep(0.3);

        // Step 15: Logout
        this.clients.auth.post('/logout', {}, 200);
    }
}