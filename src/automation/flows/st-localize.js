// Keep the engine's English error and numeric coordinates intact. Translate
// only diagnostics rendered by the Spanish editor.
const detail={
 'Expression evaluation limit reached.':'Se alcanzó el límite de evaluación de expresiones.',
 'Too many tokens.':'Demasiados símbolos.',
 'Unclosed comment.':'Comentario sin cerrar.',
 'Unexpected character.':'Carácter inesperado.',
 'IF requires a BOOL condition.':'IF requiere una condición BOOL.',
 'Arithmetic overflow.':'Desbordamiento aritmético.',
 'Division by zero.':'División entre cero.',
 'Expected + or - for TIME arithmetic.':'Usa + o - para operar con TIME.',
 'Expected numeric operands.':'Se esperaban operandos numéricos.',
 'LIMIT minimum exceeds maximum.':'En LIMIT el mínimo supera al máximo.',
 'MOD requires integer operands.':'MOD requiere operandos enteros.',
 'MOD requires integers.':'MOD requiere enteros.',
 'NOT requires BOOL.':'NOT requiere BOOL.',
 'Expected a numeric operand.':'Se esperaba un operando numérico.',
 'Declare block instances in VAR.':'Declara las instancias de bloque en VAR.',
 'Block instance or memory limit exceeded.':'Límite de instancias de bloque o memoria superado.',
 'Block instances do not take scalar initializers.':'Las instancias de bloque no admiten inicializadores escalares.',
 'Expected an identifier.':'Se esperaba un identificador.',
 'Expected ST statements or a declared program.':'Se esperaban instrucciones ST o un programa declarado.',
 'More than 16 nested control statements.':'Hay más de 16 sentencias de control anidadas.',
 'More than 32 FUNCTION_BLOCK definitions.':'Hay más de 32 definiciones FUNCTION_BLOCK.',
 'Only one PROGRAM is allowed.':'Solo se admite un PROGRAM.',
 'Expected an integer CASE label.':'Se esperaba una etiqueta CASE entera.',
 'Expression is too long.':'La expresión es demasiado larga.',
 'Expression nesting exceeds 32 levels.':'La expresión supera los 32 niveles de anidación.',
 'Number must be finite.':'El número debe ser finito.',
 'Use a literal initializer.':'Inicializa con un literal.',
 'Expected a JSON object with up to 64 inputs.':'Usa un objeto JSON con hasta 64 entradas.',
 'Scan time must be 1 to 60,000 whole milliseconds.':'El período debe ser un entero de 1 a 60 000 ms.',
 'Block outputs are read-only.':'Las salidas de bloque son de solo lectura.',
 'Expected at most 65,536 characters.':'Máximo de 65 536 caracteres.',
 'Execution limit of 20,000 statements per scan reached.':'Se alcanzó el límite de 20 000 instrucciones por ciclo.',
 'CASE requires an integer selector.':'CASE requiere un selector entero.',
 'DINT out of range.':'DINT fuera de rango.',
 'Duplicate or overlapping CASE labels.':'Etiquetas CASE duplicadas o solapadas.',
 'Expected TRUE or FALSE for BOOL.':'Se esperaba TRUE o FALSE para BOOL.',
 'INT out of range (−32768 to 32767).':'INT fuera de rango (−32768 a 32767).',
 'Invalid TIME literal. Use T#1s250ms or T#500ms.':'Literal TIME no válido. Usa T#1s250ms o T#500ms.',
 'Inverted CASE range.':'Rango CASE invertido.',
 'REAL out of range.':'REAL fuera de rango.',
 'TIME must be 0 to 2,147,483,647 whole milliseconds.':'TIME admite de 0 a 2 147 483 647 milisegundos enteros.',
 'TIME requires whole milliseconds (0 to 2147483647).':'TIME requiere milisegundos enteros (0 a 2147483647).',
 'Too many CASE labels.':'Demasiadas etiquetas CASE.',
 'Statement lists allow 8,192 characters and 1,024 tokens. Use a declared PROGRAM for larger sources.':'Las listas de instrucciones admiten 8192 caracteres y 1024 símbolos. Para programas más largos declara PROGRAM.',
 'Expected a data type.':'Se esperaba un tipo de dato.',
 'More than 256 declarations in one unit.':'Hay más de 256 declaraciones en una unidad.',
 'Recursive function blocks are not supported.':'No se admiten bloques de función recursivos.'
}
export function stError(text,en){
 if(en||!text.startsWith('ST · line '))return text
 const parts=text.match(/^ST · line (\d+), column (\d+) · (.+)$/)
 if(!parts)return text
 const [,line,column,message]=parts
 const translated=Object.hasOwn(detail,message)?detail[message]:message
  .replace(/^Expected a finite number for /,'Se esperaba un número finito para ')
  .replace(/^Expected /,'Se esperaba ')
  .replace(/^Unknown type /,'Tipo desconocido ')
  .replace(/^Unknown variable /,'Variable desconocida ')
  .replace(/^Unknown function block instance /,'Instancia de bloque desconocida ')
  .replace(/^Unknown input (\w+) on /,'Entrada desconocida $1 en ')
  .replace(/^Unknown output (\w+) on /,'Salida desconocida $1 en ')
  .replace(/^Unexpected token /,'Símbolo inesperado ')
  .replace(/^Select a member of /,'Elige un miembro de ')
  .replace(/^Duplicate declaration of /,'Declaración duplicada de ')
  .replace(/^Duplicate argument /,'Argumento duplicado ')
  .replace(/^Duplicate program unit /,'Unidad de programa duplicada ')
  .replace(/^Invalid or duplicate input /,'Entrada no válida o duplicada ')
  .replace(/^Cannot assign (\w+) to /,'No se puede asignar $1 a ')
  .replace(/^Incompatible operands (\w+) and /,'Operandos incompatibles $1 y ')
  .replace(/^Variable (\w+) has not been assigned\./,'La variable $1 no tiene un valor asignado.')
  .replace(' is not a VAR_INPUT.',' no es una VAR_INPUT.')
  .replace(' is read-only.',' es de solo lectura.')
  .replace(' has no public member ',' no tiene un miembro público ')
  .replace(' requires numeric arguments.',' requiere argumentos numéricos.')
  .replace(' requires two BOOL values.',' requiere dos valores BOOL.')
  .replace(/ requires (\d+) arguments\./,' requiere $1 argumentos.')
 return 'ST · línea '+line+', columna '+column+' · '+translated
}
