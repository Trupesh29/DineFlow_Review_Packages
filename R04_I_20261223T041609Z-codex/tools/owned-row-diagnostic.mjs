import { sql } from './lib.mjs';
const sid = '59cf7134-6c6a-4c08-860b-d35b6449b8fe';
const query = "SELECT json_build_object('orders',(SELECT json_agg(json_build_object('id',id,'status',decision_status)) FROM orders WHERE session_id='" + sid + "'),'bill',(SELECT json_build_object('status',status,'subtotal',subtotal_minor::text,'total',total_minor::text) FROM bills WHERE session_id='" + sid + "'),'items',(SELECT coalesce(sum(oi.quantity),0) FROM orders o JOIN order_items oi ON oi.order_id=o.id WHERE o.session_id='" + sid + "'))::text;";
console.log(sql(query));
