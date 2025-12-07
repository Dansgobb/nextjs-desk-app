"use client"

import { useState } from "react"
import { supabase } from "../lib/supabaseClient"

export default function Home() {
  const [email, setEmail] = useState("")
  const [message, setMessage] = useState("")

  const handleLogin = async () => {
    const { error } = await supabase.auth.signInWithOtp({
      email,
    })
    if (error) setMessage(error.message)
    else setMessage("Ti abbiamo inviato un link per accedere ✉️")
  }

  return (
    <div style={{ padding: 50 }}>
      <h1>Prenotazione Postazioni</h1>

      <input
        style={{ padding: 10, width: 300 }}
        type="email"
        placeholder="email aziendale"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />

      <button
        style={{ padding: 10, marginLeft: 10 }}
        onClick={handleLogin}
      >
        Accedi
      </button>

      <p>{message}</p>
    </div>
  )
}
