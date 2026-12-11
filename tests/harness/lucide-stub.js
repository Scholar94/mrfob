// Icon stub for the offline harness: every icon renders an empty inline SVG.
import React from "react";
const make = name => function Icon(props) { return React.createElement("svg", { "data-icon": name, width: props.size || 16, height: props.size || 16, "aria-hidden": "true" }); };
export const ArrowLeft = make("ArrowLeft"), ArrowUpRight = make("ArrowUpRight"), GraduationCap = make("GraduationCap"), MapPin = make("MapPin"), MessageCircle = make("MessageCircle"), Phone = make("Phone"), Mail = make("Mail"), Clock = make("Clock"), Scissors = make("Scissors"), Sparkles = make("Sparkles"), LogOut = make("LogOut"), ShieldCheck = make("ShieldCheck"), UserRound = make("UserRound"), Users = make("Users"), KeyRound = make("KeyRound"), Menu = make("Menu"), X = make("X"), ChevronRight = make("ChevronRight");
export const CheckCircle2 = make("CheckCircle2"), Heart = make("Heart"), Play = make("Play"), Ruler = make("Ruler");
