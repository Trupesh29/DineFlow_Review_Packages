# Frontend and responsive review

All five supplied images were inspected. V01 shows a visually prominent Start preparing button while blocked. Source sets disabled for blocked tasks. The integration test verifies the server rejects a blocked start. A browser DOM assertion is still needed.

V02 shows a closure toast with the previous OCCUPIED and CLOSING display. The mutation invalidates the floor query without awaiting it. V03 shows stale counts after cleaning in the supplied image. The independent 390px capture showed Available 8 and Cleaning 0 after success. These observations support a transient refresh window. Delayed and reordered responses and obsolete action availability remain untested.

V04 shows only the completed cashier summary in the supplied desktop and mobile images. The passing scenario exercises recovery controls, but its screenshots do not capture the intermediate states. Independent intermediate captures and the full 320/390px workflow and seven viewport checks remain outstanding.

The mobile image shows upper role tabs and a fixed lower navigation. The duplicated navigation is a usability concern for later review. Source search found no operations UI call to cancelOrderItem. No visual redesign was made.
