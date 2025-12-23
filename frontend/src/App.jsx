import React, { useState, useEffect } from "react";
import axios from "axios";
import io from "socket.io-client";

const socket = io("http://localhost:4000");

export default function App() {
  const [showId, setShowId] = useState("");
  const [seats, setSeats] = useState([]);
  const [seatId, setSeatId] = useState("A1");
  const [user, setUser] = useState("");
  const [selectedSeatData, setSelectedSeatData] = useState(null);
  const [statusMessage, setStatusMessage] = useState("—");

  /* ------------------------------------------------------
     SOCKET.IO REAL-TIME LISTENER
  ------------------------------------------------------ */
  useEffect(() => {
    socket.on("seat_update", (data) => {
      setSeats(data);
      updateSeatSnapshot(seatId, data);
    });

    return () => {
      socket.off("seat_update");
    };
  }, [seatId]);

  /* ------------------------------------------------------
     AUTO FETCH SEATS WHEN showId CHANGES
  ------------------------------------------------------ */
  useEffect(() => {
    if (!showId || showId.trim() === "") return;

    const fetchSeats = async () => {
      try {
        const res = await axios.get(
          `http://localhost:4000/api/seats?showId=${showId}`
        );
        setSeats(res.data);
        updateSeatSnapshot(seatId, res.data);
      } catch (error) {
        console.log("Invalid showId or no seats found.");
      }
    };

    fetchSeats();
  }, [showId]);

  /* ------------------------------------------------------
     Helper: Update seat snapshot box
  ------------------------------------------------------ */
  const updateSeatSnapshot = (seatId, seatList) => {
    const seat = seatList.find((s) => s.seatId === seatId);
    setSelectedSeatData(seat || null);
  };

  /* ------------------------------------------------------
     Seed Show + 30 Seats
  ------------------------------------------------------ */
  const seedShow = async () => {
    const res = await axios.post("http://localhost:4000/api/seats/seed");
    setShowId(res.data.showId);
    setStatusMessage("Show created successfully!");
  };

  /* ------------------------------------------------------
     Hold Seat
  ------------------------------------------------------ */
  const holdSeat = async () => {
    if (!user) return alert("Enter your name!");
    if (!showId) return alert("Enter show ID!");

    const res = await axios.post("http://localhost:4000/api/seats/hold", {
      showId,
      seatId,
      user,
    });

    if (res.data.error) {
      alert(res.data.error);
      return;
    }

    setStatusMessage("Seat held for 60 sec.");
  };

  /* ------------------------------------------------------
     Confirm Payment (Book Seat)
  ------------------------------------------------------ */
  const confirmSeat = async () => {
    if (!user) return alert("Enter your name!");
    if (!showId) return alert("Enter show ID!");

    await axios.post("http://localhost:4000/api/seats/confirm", {
      showId,
      seatId,
      user,
    });

    setStatusMessage("Payment successful! Seat booked.");
  };

  /* ------------------------------------------------------
     UI Rendering
  ------------------------------------------------------ */
  return (
    <div style={{ padding: 40, fontFamily: "Arial" }}>
      <h1 style={{ fontSize: "28px", marginBottom: "20px" }}>
        🎟️ Book My Show – Real-Time Seat Booking
      </h1>

      <button onClick={seedShow}>Seed Show + 30 Seats</button>

      <br /><br />

      {/* ShowID Section */}
      <div>
        <label><b>Show ID:</b></label>
        <input
          style={{ marginLeft: 10, width: "300px" }}
          value={showId}
          onChange={(e) => setShowId(e.target.value)}
          placeholder="Paste showId here"
        />
      </div>

      <br />

      {/* Seat Dropdown */}
      <div>
        <label><b>Seat:</b></label>
        <select
          style={{ marginLeft: 10 }}
          value={seatId}
          onChange={(e) => {
            setSeatId(e.target.value);
            updateSeatSnapshot(e.target.value, seats);
          }}
        >
          {Array.from({ length: 30 }).map((_, i) => (
            <option key={i}>A{i + 1}</option>
          ))}
        </select>
      </div>

      <br />

      {/* Name */}
      <div>
        <label><b>Your Name:</b></label>
        <input
          style={{ marginLeft: 10 }}
          value={user}
          onChange={(e) => setUser(e.target.value)}
          placeholder="Enter your name"
        />

        <button style={{ marginLeft: 10 }} onClick={holdSeat}>
          Checkout (Hold)
        </button>

        <button style={{ marginLeft: 10 }} onClick={confirmSeat}>
          Confirm Payment
        </button>
      </div>

      <br />

      <div>
        <b>Status:</b> {statusMessage}
      </div>

      <br />

      {/* Seat Snapshot */}
      <h3>Seat Snapshot</h3>
      <div
        style={{
          border: "1px solid #ccc",
          padding: "15px",
          borderRadius: "8px",
          width: "380px",
          background: "#f9f9f9",
        }}
      >
        {selectedSeatData ? (
          <pre style={{ margin: 0, fontSize: "14px" }}>
{JSON.stringify(selectedSeatData, null, 2)}
          </pre>
        ) : (
          "Enter ShowID to load seat snapshot."
        )}
      </div>

      <br />

      {/* Full Seat Layout */}
      <h3>All Seats</h3>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          maxWidth: "700px",
        }}
      >
        {seats.map((s) => {
          const bg =
            s.status === "AVAILABLE"
              ? "#d4f5d4"
              : s.status === "HELD"
              ? "#fff3a3"
              : "#ffb3b3";

          return (
            <div
              key={s.seatId}
              style={{
                padding: "10px",
                margin: "5px",
                background: bg,
                borderRadius: "6px",
                width: "80px",
                textAlign: "center",
                fontSize: "13px",
                fontWeight: "bold",
                boxShadow: "0px 0px 5px rgba(0,0,0,0.1)",
              }}
            >
              {s.seatId}
              <br />
              <small>{s.status}</small>
            </div>
          );
        })}
      </div>
    </div>
  );
}
