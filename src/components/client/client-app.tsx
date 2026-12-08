"use client";

import { useMemo, useState } from "react";
import type { Appointment } from "@/lib/types";
import { useApp } from "@/lib/store";
import { toggleServiceSelection } from "@/lib/utils";
import { StepServices } from "./step-services";
import { StepSchedule } from "./step-schedule";
import { StepDetails } from "./step-details";
import { StepDone } from "./step-done";

export type ClientStep = "servicos" | "horario" | "dados" | "confirmado";

export function ClientApp() {
  const { data } = useApp();
  const [step, setStep] = useState<ClientStep>("servicos");
  const [selected, setSelected] = useState<string[]>([]);
  const [date, setDate] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [booked, setBooked] = useState<Appointment | null>(null);

  // Serviços pausados no painel somem da seleção automaticamente
  const activeServices = data.services.filter((s) => s.active);
  const chosen = useMemo(
    () => activeServices.filter((s) => selected.includes(s.id)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.services, selected]
  );
  const totalDuration = chosen.reduce((a, s) => a + s.duration, 0);
  const totalPrice = chosen.reduce((a, s) => a + s.price, 0);

  const restart = () => {
    setSelected([]);
    setDate(null);
    setTime(null);
    setBooked(null);
    setStep("servicos");
  };

  return (
    <div className="absolute inset-0">
      {step === "servicos" && (
        <StepServices
          selected={selected}
          onToggle={(id) => setSelected((cur) => toggleServiceSelection(data.services, cur, id))}
          totalDuration={totalDuration}
          totalPrice={totalPrice}
          count={chosen.length}
          onNext={() => setStep("horario")}
        />
      )}
      {step === "horario" && (
        <StepSchedule
          services={chosen}
          totalDuration={totalDuration}
          totalPrice={totalPrice}
          date={date}
          time={time}
          onDate={(d) => {
            setDate(d);
            setTime(null);
          }}
          onTime={setTime}
          onBack={() => setStep("servicos")}
          onNext={() => setStep("dados")}
        />
      )}
      {step === "dados" && date && time && (
        <StepDetails
          services={chosen}
          totalDuration={totalDuration}
          totalPrice={totalPrice}
          date={date}
          time={time}
          onBack={() => setStep("horario")}
          onBooked={(apt) => {
            setBooked(apt);
            setStep("confirmado");
          }}
        />
      )}
      {step === "confirmado" && booked && <StepDone appointment={booked} onRestart={restart} />}
    </div>
  );
}
