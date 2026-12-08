const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function renderMarkdownSafe(value){
 const blocks=String(value||'').split(/\r?\n/);let html='',list=false,inCode=false,inTable=false;
 const inline=t=>escape(t).replace(/`([^`]+)`/g,'<code>$1</code>').replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>');
 for(let index=0;index<blocks.length;index++){const line=blocks[index];
  if(!inCode&&/^\s*\|.*\|\s*$/.test(line)){
   if(list){html+='</ul>';list=false}
   if(/^\s*\|[\s:|\-]+\|\s*$/.test(line))continue;
   const cells=line.trim().slice(1,-1).split('|').map(v=>inline(v.trim()));
   if(!inTable){html+='<div class="table-wrap"><table><thead><tr>'+cells.map(v=>'<th>'+v+'</th>').join('')+'</tr></thead><tbody>';inTable=true}
   else html+='<tr>'+cells.map(v=>'<td>'+v+'</td>').join('')+'</tr>';
   continue;
  }
  if(inTable){html+='</tbody></table></div>';inTable=false}
  if(/^```/.test(line)){if(list){html+='</ul>';list=false}html+=inCode?'</code></pre>':'<pre class="lesson-code"><code>';inCode=!inCode;continue}if(inCode){html+=escape(line)+'\n';continue}const heading=line.match(/^(#{1,4})\s+(.+)/);const item=line.match(/^\s*(?:[-*]|\d+\.)\s+(.+)/);if(item){if(!list){html+='<ul>';list=true}html+='<li>'+inline(item[1])+'</li>';continue}if(list){html+='</ul>';list=false}if(heading){html+=`<h3>${inline(heading[2])}</h3>`}else if(line.trim()&&line.trim()!=='---'){html+='<p>'+inline(line)+'</p>'}
 }
 if(inTable)html+='</tbody></table></div>';if(list)html+='</ul>';if(inCode)html+='</code></pre>';return html;
}
