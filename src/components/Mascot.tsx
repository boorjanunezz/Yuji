import { useEffect } from "react";
import { useUi } from "../lib/store";
import { moodOf, usePet } from "../lib/pet";
import { PetFace } from "./PetFace";

export function usePetTick() {
  const tick = usePet((s) => s.tick);
  useEffect(() => {
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, [tick]);
}

export function Mascot() {
  const playing = useUi((s) => s.media.playing && s.media.has);
  const pet = usePet((s) => s.pet);
  const react = usePet((s) => s.react);
  usePetTick();
  const mood = moodOf(pet, react, playing);
  return (
    <span className={"mascot mood-" + mood}>
      <PetFace mood={mood} />
      {mood === "sleep" && <i className="zz">z</i>}
      {mood === "angry" && <i className="vein">💢</i>}
    </span>
  );
}
