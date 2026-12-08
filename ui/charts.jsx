import React from 'react';
import {createRoot} from 'react-dom/client';

const roots = new WeakMap();
const css = `
.react-chart-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin:0 0 24px}
.react-chart{min-width:0;border:1px solid #282f3a;border-radius:8px;background:#080b10;padding:18px 18px 14px}
.react-chart h2{margin:0;color:#f4f5f8;font-size:15px;letter-spacing:0}
.react-chart p{margin:4px 0 0;color:#98a2b3;font-size:12px}
.react-chart svg{width:100%;height:168px;display:block;overflow:visible;margin-top:14px}
.react-chart .axis{fill:#97a3b4;font:10px sans-serif}.react-chart .value{fill:#f2f4f8;font:11px sans-serif;font-weight:600}
.react-chart .gridline{stroke:#303642;stroke-dasharray:4 4;stroke-width:1}
.react-chart-empty{min-height:168px;display:grid;place-items:center;text-align:center;color:#98a2b3;font-size:13px}
.react-chart-list{display:flex;flex-wrap:wrap;gap:6px 16px;margin:8px 0 0;padding:0;list-style:none;color:#b9c3d0;font-size:12px}
.react-chart-list li{display:flex;align-items:center;gap:6px}.react-chart-list li:before{content:'';width:7px;height:7px;background:#e44859;border-radius:2px}
@media(max-width:760px){.react-chart-grid{grid-template-columns:1fr}}
`;
function Chart({title,description,rows,empty}) {
 const maximum = Math.max(1,...rows.map(([,value])=>value));
 const visible = rows.slice(0,8);
 const width = 420, height = 150, top = 12, bottom = 122;
 const step = width / Math.max(visible.length,1);
 return <article className="react-chart"><h2>{title}</h2><p>{description}</p>{empty ? <div className="react-chart-empty">Ainda não há dados para exibir.</div> : <><svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${title}: ${rows.map(([label,value])=>`${label}: ${value}`).join(', ')}`} preserveAspectRatio="none">
 {[0,.25,.5,.75,1].map(x=><line key={x} x1="0" x2={width} y1={bottom-x*(bottom-top)} y2={bottom-x*(bottom-top)} className="gridline"/>)}
 {visible.map(([label,value],i)=>{const barHeight=value/maximum*(bottom-top-16); const x=step*i+step*.25;return <g key={label}><rect x={x} y={bottom-barHeight} width={step*.5} height={barHeight} rx="4" fill="#d73348"/><text className="value" x={x+step*.25} y={Math.max(11,bottom-barHeight-5)} textAnchor="middle">{value}</text></g>})}
 </svg><ul className="react-chart-list">{rows.map(([label,value])=><li key={label}>{label}: {value}</li>)}</ul></>}</article>;
}
function PortfolioCharts({categories,assigned,totalClients,documentCount}){
 return <><style>{css}</style><div className="react-chart-grid"><Chart title="Documentos por tipo" description="Distribuição dos documentos da carteira" rows={categories} empty={!documentCount}/><Chart title="Atendimento" description="Clientes com e sem atendente" rows={[["Com atendente",assigned],["Sem atendente",totalClients-assigned]]} empty={!totalClients}/></div></>;
}
window.renderPortfolioCharts = (element, categories, assigned, totalClients, documentCount) => {
 let root = roots.get(element);
 if (!root) { root = createRoot(element); roots.set(element,root); }
 root.render(<PortfolioCharts categories={categories} assigned={assigned} totalClients={totalClients} documentCount={documentCount}/>);
};
