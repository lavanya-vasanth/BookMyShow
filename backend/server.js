import { redisSubscriber } from "./redis.js";

redisSubscriber.pSubscribe("__keyevent@0__:expired", async (key) => {
  const parts = key.split(":");
  const showId = parts[1];
  const seatId = parts[2];

  console.log("TTL expired → releasing seat:", seatId);

  await db.query(
    "UPDATE seats SET status='AVAILABLE', updatedBy=NULL WHERE showId=? AND seatId=?",
    [showId, seatId]
  );

  const [rows] = await db.query("SELECT * FROM seats WHERE showId=?", [showId]);
  io.emit("seat_update", rows);
});
