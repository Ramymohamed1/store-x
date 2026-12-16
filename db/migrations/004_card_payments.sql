-- Card payments through the gateway. The order is placed before the card is
-- typed, so the method is recorded as 'card' with payment_status left unpaid
-- until a verified callback arrives.
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_payment_method_check;
ALTER TABLE orders ADD CONSTRAINT orders_payment_method_check
  CHECK (payment_method IN ('cod', 'instapay', 'card'));
