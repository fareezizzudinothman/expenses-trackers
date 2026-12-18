export const CURRENCIES = ['MYR', 'USD', 'SGD', 'EUR', 'GBP', 'JPY', 'AUD', 'CNY', 'IDR', 'THB', 'INR', 'SAR', 'BND', 'HKD', 'KRW', 'AED', 'NZD', 'CAD', 'PHP', 'VND'];
export const PAYMENTS = ['cash', 'debit_card', 'credit_card', 'qr_pay', 'ewallet', 'shopeepay', 'tiktokpay', 'transfer'];
export const today = () => new Date().toLocaleDateString('en-CA');
export const monthNow = () => today().slice(0, 7); // local time, not UTC
