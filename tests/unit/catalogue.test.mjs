import { filterProducts, sortProducts, relatedProducts, categoriesOf, sizesOf, findProductByCode, DEFAULT_CATALOGUE_FILTERS as D } from "../../src/catalogue.js";
let pass=0, fail=0; const ok=(n,c,d="")=>{ c?pass++:fail++; console.log((c?"PASS ":"FAIL ")+n+(c?"":" -> "+JSON.stringify(d))); };
const T=ms=>({toMillis:()=>ms});
const P=[
 {id:"a",name:"Navy Senator",sku:"S1",category:"Corporate",price:50000,stock:3,featured:true,availableColors:["Navy","Black"],fabricOptions:["Wool"],availableSizes:["M","L"],createdAt:T(3)},
 {id:"b",name:"Ankara Gown",sku:"G1",category:"Traditional",price:80000,stock:0,availableColors:["Red"],fabricOptions:["Ankara"],availableSizes:["S","M"],createdAt:T(5)},
 {id:"c",name:"White Agbada",sku:"A1",category:"Traditional",price:120000,stock:2,featured:true,availableColors:["White"],fabricOptions:["Aso-oke"],availableSizes:["XL","10","2"],createdAt:T(1)},
 {id:"d",name:"Hidden Item",category:"Corporate",price:10,stock:5,active:false},
 {id:"e",name:"Navy Blazer",category:"Corporate",price:55000,stock:4,availableColors:["Navy"],fabricOptions:["Wool"],createdAt:T(9)}];
const ids=l=>l.map(x=>x.id).join("");
ok("Archived products never shown", !filterProducts(P).some(p=>p.id==="d"));
ok("Search matches name+colour words (AND)", ids(filterProducts(P,{...D,search:"navy wool"}))==="ae", ids(filterProducts(P,{...D,search:"navy wool"})));
ok("Search is case-insensitive and covers SKU", ids(filterProducts(P,{...D,search:"g1"}))==="b");
ok("Category filter", ids(filterProducts(P,{...D,category:"Traditional"}))==="bc");
ok("Size filter", ids(filterProducts(P,{...D,size:"m"}))==="ab");
ok("Price range inclusive", ids(filterProducts(P,{...D,minPrice:"50000",maxPrice:"80000"}))==="abe");
ok("Max price only", ids(filterProducts(P,{...D,maxPrice:"50000"}))==="a");
ok("In-stock only excludes zero stock", ids(filterProducts(P,{...D,inStockOnly:true}))==="ace");
ok("Featured only", ids(filterProducts(P,{...D,featuredOnly:true}))==="ac");
ok("Combined filters", ids(filterProducts(P,{...D,category:"Corporate",inStockOnly:true,maxPrice:"52000"}))==="a");
ok("Garbage price inputs ignored", ids(filterProducts(P,{...D,minPrice:"abc"}))==="abce");
ok("Sort featured first then name", ids(sortProducts(filterProducts(P),"featured"))==="acbe", ids(sortProducts(filterProducts(P),"featured")));
ok("Sort price asc", ids(sortProducts(filterProducts(P),"price-asc"))==="aebc");
ok("Sort price desc", ids(sortProducts(filterProducts(P),"price-desc"))==="cbea");
ok("Sort newest", ids(sortProducts(filterProducts(P),"newest"))==="ebac");
ok("Sort name A-Z", ids(sortProducts(filterProducts(P),"name"))==="beac", ids(sortProducts(filterProducts(P),"name")));
ok("Sort does not mutate input", ids(P)==="abcde");
const rel=relatedProducts(P[0],P);
ok("Related: same category/fabric first, excludes self + archived", ids(rel)==="e", ids(rel));
ok("Related: respects limit", relatedProducts(P[1],P,1).length<=1);
ok("Related: empty for no match", relatedProducts({id:"z",category:"Nothing",price:0},P).length===0);
ok("Categories & sizes (numeric-aware)", categoriesOf(P).join()==="Corporate,Traditional" && sizesOf(P).join()==="2,10,L,M,S,XL", sizesOf(P));
const Q=[{id:"x",name:"X",sku:"MFO-001",barcode:" 6001234567890 "},{id:"y",name:"Y",sku:"6001234567890"},{id:"z",name:"Z",sku:"ARC",barcode:"999",active:false}];
ok("Scan: barcode match (whitespace tolerant)", findProductByCode(Q,"6001234567890")?.id==="x");
ok("Scan: barcode wins over another product's SKU", findProductByCode(Q,"6001234567890")?.id!=="y");
ok("Scan: SKU fallback is case-insensitive", findProductByCode(Q,"mfo-001")?.id==="x");
ok("Scan: archived products are not sellable", findProductByCode(Q,"999")===null);
ok("Scan: empty/unknown codes return null", findProductByCode(Q,"  ")===null && findProductByCode(Q,"nope")===null);
const PUBP=[{id:"a",name:"A",price:1,availability:"available"},{id:"b",name:"B",price:2,availability:"made_to_order"},{id:"c",name:"C",price:3,availability:"sold_out"},{id:"d",name:"D",price:4}];
ok("Availability filter on PUBLIC products (no stock field): hides only sold-out", ids(filterProducts(PUBP,{...D,inStockOnly:true}))==="ab", ids(filterProducts(PUBP,{...D,inStockOnly:true})));
ok("Stock-based filter still works for signed-in products without availability", ids(filterProducts([{id:"x",stock:2},{id:"y",stock:0}],{...D,inStockOnly:true}))==="x");
console.log(`\n${pass}/${pass+fail} passed`); process.exit(fail?1:0);
