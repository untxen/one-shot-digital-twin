(* Latch contact even when sampling stops after the first pulse. *)
Contactos := MAX(PrimerPulso, Total);
Parada := Contactos > 0;
IF Parada THEN
  Permiso := FALSE;
ELSE
  Permiso := TRUE;
END_IF;
