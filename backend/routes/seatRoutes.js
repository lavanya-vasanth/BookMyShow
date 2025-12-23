import express from "express";
import db from "../db.js";
import redis from "../redis.js";        // normal Redis client for GET/SET/DEL
import { io } from "../server.js";
import { v4 as uuidv4 } from "uuid";

const router = express.Router();

/* ----------------------------------------------------
   1️⃣ SEED SHOW + 30 SEATS (UUID showId)
---------------------------------------------------- */
router.post("/seed", async (req, res) => {
  try {
    const showId = uuidv4(); // long showId

    await db.query("INSERT INTO shows (id) VALUES (?)", [showId]);

    const seatsArr = [];
    for (let i = 1; i <= 30; i++) {
      seatsArr.push([`A${i}`, showId, "AVAILABLE", null]);
    }

    await db.query(
      "INSERT INTO seats (seatId, showId, status, updatedBy) VALUES ?",
      [seatsArr]
    );

    res.json({ showId });

  } catch (error) {
    console.error("Seed Error:", error);
    res.status(500).json({ error: "Seed failed" });
  }
});

/* ----------------------------------------------------
   2️⃣ GET ALL SEATS FOR A SHOW
---------------------------------------------------- */
router.get("/", async (req, res) => {
  try {
    const { showId } = req.query;

    const [rows] = await db.query(
      "SELECT * FROM seats WHERE showId=? ORDER BY seatId ASC",
      [showId]
    );

    res.json(rows);

  } catch (error) {
    console.error("Get seats error:", error);
    res.status(500).json({ error: "Failed to fetch seats" });
  }
});

/* ----------------------------------------------------
   3️⃣ HOLD SEAT (60 sec TTL)
---------------------------------------------------- */
router.post("/hold", async (req, res) => {
  try {
    const { showId, seatId, user } = req.body;
    const redisKey = `seat:${showId}:${seatId}`;

    // Prevent multiple holds
    const exists = await redis.exists(redisKey);
    if (exists) {
      return res.json({ error: "Seat already held by another user" });
    }

    // HOLD seat for 60 seconds in Redis
    await redis.set(redisKey, user, { EX: 60 });

    // Update MySQL
    await db.query(
      "UPDATE seats SET status='HELD', updatedBy=? WHERE showId=? AND seatId=?",
      [user, showId, seatId]
    );

    // Broadcast update
    const [rows] = await db.query("SELECT * FROM seats WHERE showId=?", [showId]);
    io.emit("seat_update", rows);

    res.json({ status: "HELD" });

  } catch (error) {
    console.error("Hold error:", error);
    res.status(500).json({ error: "Hold failed" });
  }
});

/* ----------------------------------------------------
   4️⃣ CONFIRM PAYMENT (BOOK SEAT)
---------------------------------------------------- */
router.post("/confirm", async (req, res) => {
  try {
    const { showId, seatId, user } = req.body;

    await redis.del(`seat:${showId}:${seatId}`);

    await db.query(
      "UPDATE seats SET status='BOOKED', updatedBy=? WHERE showId=? AND seatId=?",
      [user, showId, seatId]
    );

    const [rows] = await db.query("SELECT * FROM seats WHERE showId=?", [showId]);
    io.emit("seat_update", rows);

    res.json({ status: "BOOKED" });

  } catch (error) {
    console.error("Confirm error:", error);
    res.status(500).json({ error: "Booking failed" });
  }
});

/* ----------------------------------------------------
   5️⃣ CANCEL HOLD (optional)
---------------------------------------------------- */
router.post("/cancel", async (req, res) => {
  try {
    const { showId, seatId } = req.body;

    await redis.del(`seat:${showId}:${seatId}`);

    await db.query(
      "UPDATE seats SET status='AVAILABLE', updatedBy=NULL WHERE showId=? AND seatId=?",
      [showId, seatId]
    );

    const [rows] = await db.query("SELECT * FROM seats WHERE showId=?", [showId]);
    io.emit("seat_update", rows);

    res.json({ status: "AVAILABLE" });

  } catch (error) {
    console.error("Cancel error:", error);
    res.status(500).json({ error: "Cancel failed" });
  }
});

export default router;
