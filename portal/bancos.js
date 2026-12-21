const bankCatalog = [
 ["bb", "001", "Banco do Brasil", "banco do brasil|bco do brasil|bb"],
 ["brb", "070", "BRB", "brb|banco de brasilia"],
 ["bradesco", "237", "Bradesco", "bradesco"],
 ["caixa", "104", "Caixa Econômica Federal", "cef|caixa economica|caixa federal|caixa"],
 ["itau", "341", "Itaú Unibanco", "itau|unibanco"],
 ["santander", "033", "Santander", "santander"],
 ["bmg", "318", "Banco BMG", "bmg"],
 ["pan", "623", "Banco Pan", "pan|panamericano"],
 ["daycoval", "707", "Daycoval", "daycoval"],
 ["safra", "422", "Safra", "safra"],
 ["inter", "077", "Banco Inter", "banco inter|bco inter|intermedium|inter"],
 ["sicredi", "748", "Sicredi", "sicredi"],
 ["sicoob", "756", "Sicoob", "sicoob|bancoob"],
 ["c6", "336", "C6 Bank", "c6|c6bank"],
 ["mercantil", "389", "Mercantil do Brasil", "mercantil do brasil|banco mercantil|mercantil"],
 ["bv", "655", "Banco BV", "bv|votorantim"],
 ["banrisul", "041", "Banrisul", "banrisul"],
 ["pine", "643", "Banco Pine", "pine"],
 ["btg", "208", "BTG Pactual", "btg"],
 ["original", "212", "Banco Original", "banco original"],
 ["nubank", "260", "Nubank", "nubank|nu pagamentos"],
 ["picpay", "380", "PicPay", "picpay"],
 ["banpara", "037", "Banpará", "banpara"],
 ["banese", "047", "Banese", "banese"],
 ["banestes", "021", "Banestes", "banestes"],
 ["bnb", "004", "Banco do Nordeste", "bnb|banco do nordeste"],
 ["amazonia", "003", "Banco da Amazônia", "basa|banco da amazonia"],
 ["unicred", "136", "Unicred", "unicred"],
 ["cresol", "133", "Cresol", "cresol"],
 ["sofisa", "637", "Sofisa", "sofisa"],
 ["industrial", "604", "Banco Industrial do Brasil", "industrial do brasil"],
 ["paulista", "611", "Banco Paulista", "banco paulista"],
 ["tribanco", "634", "Tribanco", "tribanco|banco triangulo"],
 ["abc", "246", "ABC Brasil", "abc brasil"],
 ["bancoarbi", "213", "Banco Arbi", "arbi"],
 ["bs2", "218", "Banco BS2", "bs2"],
 ["topazio", "082", "Banco Topázio", "topazio"],
 ["ailos", "085", "Ailos", "ailos"],
 ["almah", "", "Almah Conta", "almah"],
 ["artta", "482", "Artta", "artta"],
 ["asaas", "461", "Asaas", "asaas"],
 ["bkbank", "", "BK Bank", "bk bank|bkbank"],
 ["bnp", "752", "BNP Paribas", "bnp paribas|bnp paripas"],
 ["bmp", "274", "Banco BMP", "bmp"],
 ["rendimento", "633", "Banco Rendimento", "rendimento"],
 ["boa", "755", "Bank of America", "bank of america|bofa"],
 ["bees", "", "Bees Bank", "bees bank|beesbank"],
 ["capitual", "", "Capitual", "capitual"],
 ["contasimples", "023", "Conta Simples", "conta simples"],
 ["contbank", "", "Contbank", "contbank"],
 ["cora", "403", "Cora", "cora"],
 ["credisis", "097", "Credisis", "credisis"],
 ["dock", "301", "Dock", "dock"],
 ["duepay", "", "DuePay", "duepay"],
 ["efi", "364", "Efí", "efi|gerencianet"],
 ["grafeno", "", "Grafeno", "grafeno"],
 ["ifood", "595", "iFood Pago", "ifood pago"],
 ["infinitepay", "", "InfinitePay", "infinitepay"],
 ["ip4y", "", "IP4Y", "ip4y"],
 ["iugu", "401", "Iugu", "iugu|iugo"],
 ["letsbank", "630", "LetsBank", "letsbank|lets bank"],
 ["linker", "", "Linker", "linker"],
 ["mufg", "456", "MUFG", "mufg"],
 ["magalupay", "396", "MagaluPay", "magalupay|magalu pay"],
 ["mercadopago", "323", "Mercado Pago", "mercado pago|mercadopago"],
 ["modobank", "", "ModoBank", "modobank|modo bank"],
 ["multiplo", "", "Múltiplo Bank", "multiplo bank"],
 ["neon", "536", "Neon", "neon"],
 ["omie", "", "Omie.Cash", "omie"],
 ["omni", "613", "Omni", "omni"],
 ["orionpay", "", "OrionPay", "orionpay"],
 ["pagseguro", "290", "PagSeguro", "pagseguro|pagbank"],
 ["paycash", "", "PayCash", "paycash"],
 ["pinbank", "529", "PinBank", "pinbank"],
 ["quality", "", "Quality Digital Bank", "quality digital bank"],
 ["recargapay", "", "RecargaPay", "recargapay|recarga pay"],
 ["sisprime", "084", "Sisprime", "sisprime"],
 ["squid", "", "Squid Soluções Financeiras", "squid"],
 ["starbank", "", "StarBank", "starbank|star bank"],
 ["stone", "197", "Stone", "stone"],
 ["sulcredi", "273", "Sulcredi", "sulcredi"],
 ["transfeera", "593", "Transfeera", "transfeera|transfera"],
 ["uniprime", "099", "Uniprime", "uniprime"],
 ["uzzipay", "552", "UzziPay", "uzzipay"],
 ["xp", "102", "XP Investimentos", "xp investimentos|xp"],
 ["zemo", "", "Zemo Bank", "zemo"]
];

// O código da origem pode identificar mais de uma marca.
const localPng = [
  ["012-inbursa","Inbursa"], ["025-alfa","Banco Alfa","alfa"],
  ["1000-sabemi","Sabemi"], ["1019-equatorial","Equatorial"], ["1024-geap","GEAP"],
  ["105-lecca","Lecca"], ["1059-uniprev","Uniprev"], ["1062-comprev","Comprev"],
  ["1198-casembrapa","Casembrapa"], ["149-facta","Facta"], ["1852-baru","Baru"],
  ["254-parana","Paraná Banco","parana banco|banco parana|parana"],
  ["335-digio","Digio"], ["465-capitalconsig","Capital Consig","capital ?consig"],
  ["465-queromaiscredito","Quero Mais Crédito","quero ?mais( ?credito)?|quero"],
  ["521-peak","Peak"], ["532-eagle","Eagle"], ["654-digimais","Digimais","digi ?mais"]
];
for (const [key,name,pattern] of localPng)
  bankCatalog.push([key,key.split("-")[0],name,pattern || key.split("-")[1],"png"]);
bankCatalog.push(["sicoob","090","Sicoob","sicoob"]);
const bankPatterns = bankCatalog.map(([key,code,name,pattern,ext="svg"]) => ({
  key,code,name,src:"/portal/bancos/"+key+"."+ext,
  match:new RegExp("\\b(?:" + pattern + ")\\b")
}));
let importedBanks = [], loadingBanks;
const importedImages = new Map();
function loadBankLogos() {
  return loadingBanks ??= api("bank-logos").then(rows => {
    importedBanks = rows.map(({id,code,slug}) => ({
      id,code,name:slug.replace(/[-_]/g," ").replace(/\b\w/g,c=>c.toUpperCase()),
      match:new RegExp("\\b"+slug.split(/[-_]/).join("[ _-]?")+"\\b")
    }));
  }).catch(()=>{ loadingBanks=null; });
}
function resolveBank(id, ...labels) {
  const code = String(id||"").padStart(3,"0");
  const banks = bankPatterns.concat(importedBanks);
  const candidates = banks.filter(b=>b.code===code);
  for (const label of labels) {
    const name = norm(label);
    const hit = (candidates.length ? candidates : banks).find(b=>b.match.test(name));
    if (hit) return hit;
  }
  return candidates[0];
}
function setBankImage(img,bank) {
  const fallback="/portal/bancos/padrao.svg";
  img.onerror=()=>{ img.onerror=null; img.src=fallback; };
  img.src=bank?.src || fallback;
  if (!bank?.id) return;
  if (!importedImages.has(bank.id))
    importedImages.set(bank.id,api("bank-logos/"+bank.id,null,true).then(blob=>URL.createObjectURL(blob)));
  importedImages.get(bank.id).then(src=>{img.src=src;}).catch(()=>importedImages.delete(bank.id));
}
