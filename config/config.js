export const config = {
    influxDb: {
        url: __ENV.INFLUX_URL || 'http://localhost:8086',
        db: __ENV.INFLUX_DB || 'k6',
        token: __ENV.INFLUX_TOKEN || ''
    },
    baseUrls: {
        person: __ENV.AUTH_URL || 'http://localhost:8787',
        users: __ENV.USERS_URL || 'https://users.api.example.com',
        orders: __ENV.ORDERS_URL || 'https://orders.api.example.com',
        payment: __ENV.PAYMENT_URL || 'https://payment.api.example.com'
    },

    dataSource: __ENV.DATA_SOURCE || 'generated', // 'csv' or 'generated'
    csvPath: __ENV.CSV_PATH || './data/users.csv',
    journey: __ENV.JOURNEY || 'all' // 'all', 'UserRegistration', 'Checkout', etc.

};