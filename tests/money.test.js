import { test, assertEqual } from './runner.js';
import { formatAmount, formatMoney, parseAmount, keypadPress, MAX_AMOUNT } from '../app/js/logic/money.js';

test('money: formatAmount groups thousands with a narrow no-break space', () => {
  assertEqual(formatAmount(0), '0');
  assertEqual(formatAmount(12500), '12 500');
  assertEqual(formatAmount(1234567), '1 234 567');
  assertEqual(formatAmount(-51000), '-51 000');
});

test('money: formatMoney adds FCFA after a no-break space', () => {
  assertEqual(formatMoney(12500), '12 500 FCFA');
});

test('money: parseAmount accepts digits and spaces only', () => {
  assertEqual(parseAmount('12 500'), 12500);
  assertEqual(parseAmount('12 500'), 12500);
  assertEqual(parseAmount('0'), 0);
  assertEqual(parseAmount(''), null);
  assertEqual(parseAmount('12,5'), null);
  assertEqual(parseAmount('-3'), null);
});

test('money: keypadPress builds the amount without leading zeros', () => {
  assertEqual(keypadPress('', '0'), '');
  assertEqual(keypadPress('', '000'), '');
  assertEqual(keypadPress('12', '000'), '12000');
  assertEqual(keypadPress('1', '5'), '15');
});

test('money: keypadPress back deletes the last digit', () => {
  assertEqual(keypadPress('125', 'back'), '12');
  assertEqual(keypadPress('', 'back'), '');
});

test('money: keypadPress never exceeds 12 digits', () => {
  assertEqual(MAX_AMOUNT, 999999999999);
  assertEqual(keypadPress('999999999999', '1'), '999999999999');
  assertEqual(keypadPress('9999999999', '000'), '9999999999');
});
