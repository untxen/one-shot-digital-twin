// Simulated dosing station. Use 100 ms scans.
FUNCTION_BLOCK DosingHead
VAR_INPUT
    enable, bottlePresent, clear : BOOL;
    doseTime : TIME;
END_VAR
VAR_OUTPUT
    valveOpen, complete : BOOL;
    bottles : INT;
END_VAR
VAR
    dose : TON;
    total : CTU;
END_VAR

dose(IN := enable AND bottlePresent AND NOT clear, PT := doseTime);
complete := dose.Q;
valveOpen := enable AND bottlePresent AND NOT complete AND NOT clear;
total(CU := complete, R := clear, PV := 100);
bottles := total.CV;
END_FUNCTION_BLOCK

PROGRAM BatchFilling
VAR_INPUT
    lineEnabled : BOOL := TRUE;
    sensorA : BOOL := TRUE;
    sensorB, clearBatch : BOOL := FALSE;
END_VAR
VAR_OUTPUT
    valveA, valveB : BOOL;
    filled : DINT;
    state : INT;
END_VAR
VAR
    headA, headB : DosingHead;
END_VAR

headA(enable := lineEnabled, bottlePresent := sensorA,
      clear := clearBatch, doseTime := T#300ms);
headB(enable := lineEnabled, bottlePresent := sensorB,
      clear := clearBatch, doseTime := T#500ms);

valveA := headA.valveOpen;
valveB := headB.valveOpen;
filled := headA.bottles + headB.bottles;

IF clearBatch OR NOT lineEnabled THEN
    state := 0;
ELSIF valveA OR valveB THEN
    state := 1;
ELSIF headA.complete OR headB.complete THEN
    state := 2;
ELSE
    state := 3;
END_IF;
END_PROGRAM
