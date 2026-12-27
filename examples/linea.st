(* Turntable recipe from the pulse counter. Angles in degrees. *)
Carril := Piezas MOD 4;
Giro := LIMIT(35.0, 40.0 + 8.0 * Carril, 70.0);
IF Carril >= 2 THEN
  Hombro := 46.0;
ELSE
  Hombro := 49.0;
END_IF;
