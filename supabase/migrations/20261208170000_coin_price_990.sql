-- 코인 가격을 1코인 990원으로 바꾼다 (정가 5,000원, 화면에는 80% 할인으로 표시).
-- 20261208120000_coins.sql 다음에 실행한다. 이미 들어온 구매 요청은 요청할 때의 가격(unit_price)을 그대로 쓴다.
create or replace function public.coin_unit_price() returns integer
language sql immutable set search_path = '' as $$ select 990 $$;
