import React, { useEffect, useState } from "react";
import type { Stripe } from "@stripe/stripe-js";
import Header from "../components/Header";
import RegistrationForm from "../components/RegistrationForm";
import { LessonSession } from "../types";
import "../css/lessons.scss";
import { loadStripe } from "@stripe/stripe-js";

const months = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sept",
  "Oct",
  "Nov",
  "Dec",
];

//Lessons main component
const Lessons = () => {
  const [sessions, setSessions] = useState<LessonSession[]>([]);; //info about available sessions
  const [selected, setSelected] = useState(-1); //index of selected session
  const [details, setDetails] = useState(""); //details about selected session
  const [stripePromise, setStripePromise] = useState<Promise<Stripe | null> | null>(null);

 
  //toggle selected session
  const toggleItem = (index:number) => {
    let items = sessions;
    if (selected !== -1) {
      items[selected].selected = "";
    }
    items[index].selected = "selected";
    setSelected(index);
    setSessions(items);
    setDetails(
      `You have requested a lesson for ${items[index].title} \n Please complete this form to reserve your lesson.`
    );
  };

//format session's date
const formatSession = (index: number, id: string, sessionDate: Date, time: string): LessonSession => {
  const day = sessionDate.getDate();
  const dayStr = day <= 9 ? `0${day}` : `${day}`;
  const monthStr = months[sessionDate.getMonth()];
  const dateStr = `${dayStr} ${monthStr}`;
  const title = `${dateStr} ${time}`;
  return { index, id, title, date: dateStr, time, selected: "" };
};

  //Load sessions info.
  useEffect(() => {
    fetch("http://localhost:4242/config")
      .then(res => res.json())
      .then(data => {
        setStripePromise(loadStripe(data.key));
      });

    let items:LessonSession[] = [];
    let sessionDate = new Date();

    sessionDate.setDate(sessionDate.getDate() + 9);
    items.push(formatSession(0, "first", sessionDate, "3:00 p.m."));

    sessionDate.setDate(sessionDate.getDate() + 5);
    items.push(formatSession(1, "second", sessionDate, "4:00 p.m."));

    sessionDate.setDate(sessionDate.getDate() + 7);
    items.push(formatSession(2, "third", sessionDate, "5:00 p.m."));
    setSessions(items);
  }, []);
 console.log("Selected session index: ", stripePromise);
  return (
    <main className="main-lessons">
      <Header selected="lessons" />
      {
        //Component to process user info for registration.
      }
  <RegistrationForm selected={selected} details={details} stripePromise={stripePromise} />
      <div className="lesson-title" id="title">
        <h2>Guitar lessons</h2>
      </div>
      <div className="lesson-instruction">
        Choose from one of our available lessons to get started.
      </div>
      <div className="lessons-container">
        <div className="lessons-img">
          <img src="/assets/img/lessons.png" alt="" />
        </div>
        <div id="sr-items" className="lessons-cards">
          {sessions.map((session) => (
            <div
              className={`lesson-card ${session.selected}`}
              key={session.index}
            >
              <div className="lesson-info">
                <h2 className="lesson-date">{session.date}</h2>
                <h4 className="lesson-time">{session.time}</h4>
              </div>
              <button
                className="lesson-book"
                id={session.id}
                onClick={() => toggleItem(session.index)}
              >
                Book now!
              </button>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
};

export default Lessons;
