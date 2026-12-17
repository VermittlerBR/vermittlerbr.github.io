const ddds=new Set(("11 12 13 14 15 16 17 18 19 21 22 24 27 28 31 32 33 34 35 37 38 41 42 43 44 45 46 47 48 49 51 53 54 55 61 62 63 64 65 66 67 68 69 71 73 74 75 77 79 81 82 83 84 85 86 87 88 89 91 92 93 94 95 96 97 98 99").split(" "));
function normalizeSearch(type,raw){
  if(typeof raw!=="string"||!/^\+?[\d.()\s-]+$/.test(raw.trim()))throw Error("Informe somente números e a pontuação do campo.");
  let n=raw.replace(/\D/g,"");
  if(type==="telefone"){
    if(n.length>=12&&n.startsWith("55"))n=n.slice(2);
    if(n.length===10)n=n.slice(0,2)+"9"+n.slice(2);
    if(n.length!==11)throw Error("Informe o telefone com DDD e 8 ou 9 dígitos.");
    if(!ddds.has(n.slice(0,2)))throw Error("DDD brasileiro inválido. Confira os dois primeiros dígitos.");
  }else if(type==="matricula"){
    if(!/^\d{1,10}$/.test(n))throw Error("Informe uma matrícula de até 10 dígitos.");
  }else if(type!=="cpf"||n.length!==11)throw Error("Informe os 11 dígitos do CPF.");
  return n;
}
