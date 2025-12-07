"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabaseClient";

interface Desk {
  id: number;
  code: string;
  label: string;
}

interface Booking {
  id: string;
  desk_id: number;
  user_id: string;
  day: string;
  user_email?: string;
}

export default function Dashboard() {
  const [desks, setDesks] = useState<Desk[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [allBookings, setAllBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUser(data.user));
  }, []);

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString("it-IT");
  };

  useEffect(() => {
    const fetchData = async () => {
      const { data: desksData, error: desksError } = await supabase
        .from("desks")
        .select("*");
      if (desksError) console.error(desksError);
      else setDesks(desksData || []);

      const { data: bookingsData, error: bookingsError } = await supabase
        .from("bookings")
        .select("*, user:user_id(email)")
        .eq("day", selectedDate)
        .eq("cancelled", false);

      if (bookingsError) console.error(bookingsError);
      else {
        const enriched = bookingsData?.map((b: any) => ({
          ...b,
          user_email: b.user?.email,
        }));
        setBookings(enriched || []);
      }

      const { data: allData, error: allError } = await supabase
        .from("bookings")
        .select("*, user:user_id(email)")
        .order("day", { ascending: false });
      if (allError) console.error(allError);
      else {
        const enrichedAll = allData?.map((b: any) => ({
          ...b,
          user_email: b.user?.email,
        }));
        setAllBookings(enrichedAll || []);
      }

      setLoading(false);
    };

    fetchData();
  }, [selectedDate]);

  useEffect(() => {
    const subscription = supabase
      .channel("realtime-bookings")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "bookings" },
        (payload) => {
          const newBooking = payload.new;
          const deletedBooking = payload.old;

          if (payload.eventType === "INSERT") {
            setBookings((prev) => {
              if (newBooking.day === selectedDate) return [...prev, newBooking];
              return prev;
            });
            setAllBookings((prev) => [newBooking, ...prev]);
          } else if (payload.eventType === "DELETE") {
            setBookings((prev) => prev.filter((b) => b.id !== deletedBooking.id));
            setAllBookings((prev) =>
              prev.filter((b) => b.id !== deletedBooking.id)
            );
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(subscription);
    };
  }, [selectedDate]);

  const isBooked = (desk_id: number) =>
    bookings.some((b) => b.desk_id === desk_id);

  const hasUserBooked = () =>
    bookings.some((b) => b.user_email === user?.email);

  const handleBook = async (desk_id: number) => {
    if (!user) {
      alert("Utente non loggato!");
      return;
    }
    if (hasUserBooked()) {
      alert("Hai già prenotato una postazione in questa data!");
      return;
    }
    if (isBooked(desk_id)) {
      alert("Questa postazione è già prenotata in questa data!");
      return;
    }

    const { data, error } = await supabase
      .from("bookings")
      .insert([{ desk_id, day: selectedDate }])
      .select();

    if (error) alert(error.message);
    else if (data && data.length > 0) {
      alert("Prenotazione effettuata!");
      setBookings([...bookings, data[0]]);
      setAllBookings([data[0], ...allBookings]);
    }
  };

  if (loading) return <p>Caricamento postazioni…</p>;

  const renderDeskBox = (desk: Desk) => {
    const booked = isBooked(desk.id);
    const booking = bookings.find((b) => b.desk_id === desk.id);
    const isUserBooking = booked && booking?.user_email === user?.email;

    return (
      <div
        key={desk.id}
        title={booked ? `Prenotato da ${booking?.user_email}` : "Postazione libera"}
        style={{
          width: 150,
          height: 150,
          backgroundColor: isUserBooking
            ? "#1E90FF"
            : booked
            ? "lightcoral"
            : "lightgreen",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 12,
          boxShadow: "0 3px 6px rgba(0,0,0,0.2)",
          padding: 10,
          textAlign: "center",
          transition: "transform 0.2s, box-shadow 0.2s",
          cursor: booked && !isUserBooking ? "not-allowed" : "pointer",
        }}
        onMouseEnter={(e) => {
          (e.currentTarget as HTMLDivElement).style.transform = "scale(1.05)";
          (e.currentTarget as HTMLDivElement).style.boxShadow =
            "0 6px 12px rgba(0,0,0,0.3)";
        }}
        onMouseLeave={(e) => {
          (e.currentTarget as HTMLDivElement).style.transform = "scale(1)";
          (e.currentTarget as HTMLDivElement).style.boxShadow =
            "0 3px 6px rgba(0,0,0,0.2)";
        }}
      >
        <strong style={{ color: booked ? "white" : "black", fontSize: 16 }}>
          {desk.label}
        </strong>

        {booked && booking?.user_email && (
          <span style={{ fontSize: 12, marginTop: 5 }}>{booking.user_email}</span>
        )}

        <button
          style={{
            marginTop: 10,
            padding: "6px 12px",
            fontSize: 14,
            width: "80%",
            borderRadius: 5,
            border: "none",
            cursor:
              booked && !isUserBooking
                ? "not-allowed"
                : "pointer",
            backgroundColor:
              booked && !isUserBooking
                ? "#aaa"
                : isUserBooking
                ? "#1C86EE"
                : "#4CAF50",
            color: "white",
          }}
          onClick={() => handleBook(desk.id)}
          disabled={booked || hasUserBooked()}
        >
          {booked ? (isUserBooking ? "La tua prenotazione" : "Occupato") : "Prenota"}
        </button>

        {isUserBooking && (
          <button
            style={{
              marginTop: 5,
              padding: "6px 12px",
              fontSize: 12,
              backgroundColor: "#d9534f",
              border: "none",
              borderRadius: 5,
              cursor: "pointer",
              color: "white",
            }}
            onClick={async () => {
              const { error } = await supabase
                .from("bookings")
                .delete()
                .eq("id", booking.id);
              if (error) alert(error.message);
              else {
                setBookings(bookings.filter((b) => b.id !== booking.id));
                setAllBookings(allBookings.filter((b) => b.id !== booking.id));
              }
            }}
          >
            Cancella
          </button>
        )}
      </div>
    );
  };

  return (
    <div style={{ padding: 50 }}>
      <div style={{ textAlign: "right", marginBottom: 20 }}>
        Connesso come: <strong>{user?.email}</strong>
      </div>

      <h1>Dashboard Prenotazioni</h1>

      <div style={{ marginBottom: 20 }}>
        <label>
          Seleziona giorno:{" "}
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            style={{
              padding: "5px 10px",
              borderRadius: 5,
              border: "1px solid #ccc",
              backgroundColor: "white",
              color: "black",
            }}
          />
        </label>
      </div>

      {/* Layout tavolo con 8 postazioni */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, 150px)",
          gridTemplateRows: "150px 150px 150px",
          gap: 20,
          justifyContent: "center",
          alignItems: "center",
          marginBottom: 40,
        }}
      >
        {/* Riga 1: Postazioni 1-4 */}
        {renderDeskBox(desks[0])}
        {renderDeskBox(desks[1])}
        {renderDeskBox(desks[2])}
        {renderDeskBox(desks[3])}

        {/* Riga 2: Tavolo centrale */}
        <div
          style={{
            width: "100%",
            height: 150,
            backgroundColor: "#8B4513",
            borderRadius: 10,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "white",
            fontWeight: "bold",
            gridColumn: "span 4",
          }}
        >
          Tavolo
        </div>

        {/* Riga 3: Postazioni 5-8 */}
        {renderDeskBox(desks[4])}
        {renderDeskBox(desks[5])}
        {renderDeskBox(desks[6])}
        {renderDeskBox(desks[7])}
      </div>

      <h2>Storico prenotazioni</h2>
      <table
        style={{
          marginTop: 10,
          width: "100%",
          borderCollapse: "collapse",
          textAlign: "left",
        }}
      >
        <thead>
          <tr>
            <th style={{ borderBottom: "1px solid #ccc", padding: 8 }}>Data</th>
            <th style={{ borderBottom: "1px solid #ccc", padding: 8 }}>Postazione</th>
            <th style={{ borderBottom: "1px solid #ccc", padding: 8 }}>Utente</th>
          </tr>
        </thead>
        <tbody>
          {allBookings.map((b) => (
            <tr key={b.id}>
              <td style={{ padding: 8 }}>{formatDate(b.day)}</td>
              <td style={{ padding: 8 }}>{desks.find((d) => d.id === b.desk_id)?.label}</td>
              <td style={{ padding: 8 }}>{b.user_email}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
