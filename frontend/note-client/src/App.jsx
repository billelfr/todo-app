import { useEffect, useState } from "react";
import axios from "axios";

function App() {
  const [notes, setNotes] = useState([]);
  const [text, setText] = useState("");

  const fetchNote = async () => {
    const res = await axios.get("http://localhost:3000/notes");
    setNotes(res.data);
  };

  const addNote = async () => {
    if (!text.trim()) return;
    try {
      await axios.post("http://localhost:3000/new-note", { text });
      setText("");
      fetchNote();
    } catch (error) {
      console.error("Error adding note:", error);
    }
  };


  useEffect(() => {
    fetchNote();
  }, []);

  return(
    <div>
    <h1>welcome to full stack notes app</h1>
    <input value={text} onChange={(e) => setText(e.target.value)} />
    <button onClick={addNote}>add</button>
    <ul>
       {notes.map((note, index) => (
          <li key={note.id || index}>{note.text}</li>
        ))}
    </ul>
    </div>
  )
}

export default App;