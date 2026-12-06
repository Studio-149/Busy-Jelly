// Original compact pixel lettering. 5x7 title and 3x5 numeric/status font.
const big:Record<string,string>={
 A:"0E11111F111111",B:"1E11111E11111E",C:"0F10101010100F",D:"1E11111111111E",E:"1F10101E10101F",F:"1F10101E101010",
 G:"0F10101711110F",H:"1111111F111111",I:"0E04040404040E",J:"0702020212120C",K:"11121418141211",L:"1010101010101F",
 M:"111B1515111111",N:"11191513111111",O:"0E11111111110E",P:"1E11111E101010",Q:"0E11111115120D",R:"1E11111E141211",
 S:"0F10100E01011E",T:"1F040404040404",U:"1111111111110E",V:"11111111110A04",W:"11111115151B11",X:"11110A040A1111",
 Y:"11110A04040404",Z:"1F01020408101F",
 "0":"0E11131519110E","1":"040C040404040E","2":"0E11010204081F","3":"1E01010601011E","4":"02060A121F0202",
 "5":"1F10101E01011E","6":"0E10101E11110E","7":"1F010204080808","8":"0E11110E11110E","9":"0E11110F01010E",
 " ":"00000000000000","-":"0000001F000000",".":"00000000000C0C",",":"00000000000C08",":":"000C0C000C0C00",
 ";":"000C0C000C0800","!":"04040404040004","?":"0E110102040004","'":"04040800000000",'"':"0A0A1400000000",
 "&":"0C12140C15120D","+":"0004041F040400","/":"01010204081010","(":"02040808080402",")":"08040202020408",
 "[":"0E08080808080E","]":"0E02020202020E","#":"0A1F0A0A1F0A00","%":"19190204081313","_":"0000000000001F","=":"00001F001F0000"
};
const mini:Record<string,string>={
 A:"25755",B:"65656",C:"34443",D:"65556",E:"74647",F:"74644",G:"34753",H:"55755",I:"72227",J:"11153",K:"55655",L:"44447",M:"77555",N:"57775",O:"25552",P:"65644",Q:"25573",R:"65655",S:"34216",T:"72222",U:"55557",V:"55552",W:"55577",X:"55255",Y:"55222",Z:"71247",
 "0":"75557","1":"26227","2":"71247","3":"71217","4":"55711","5":"74617","6":"74657","7":"71111","8":"75757","9":"75717",
 " ":"00000","-":"00700",".":"00002",":":"02020","/":"11244","?":"71202","!":"22202","+":"02720","%":"51245","<":"12421",">":"42124"
};
// Decode original glyphs once. Rendering hot paths then use integer row masks.
const bigRows = Object.fromEntries(Object.entries(big).map(([char,bits]) =>
 [char,Array.from({length:7},(_,y)=>parseInt(bits.slice(y*2,y*2+2),16))]));
const miniRows = Object.fromEntries(Object.entries(mini).map(([char,bits]) =>
 [char,Array.from(bits,Number)]));
export const palette=["#000000","#211936","#173045","#B99AFF","#61DDF3","#FFFFFF","#A6A1B3","#EAB76A","#8BE1BC","#F07892","#352D48","#245566","#646464","#D9D9D9","#303030","#588C7B"];
const symbols="0123456789ABCDEF";
export class Bitmap {
 width:number;height:number;private pixels:Uint8Array;
 constructor(w:number,h:number){this.width=w;this.height=h;this.pixels=new Uint8Array(w*h);}
 rect(x:number,y:number,w:number,h:number,c:number){
  for(let yy=Math.max(0,y);yy<Math.min(this.height,y+h);yy++)for(let xx=Math.max(0,x);xx<Math.min(this.width,x+w);xx++)this.pixels[yy*this.width+xx]=c;
 }
 text(text:string,x:number,y:number,c:number,small=false,scale=1,left=0,right=this.width){
  const font=small?miniRows:bigRows,gw=small?3:5,gh=small?5:7,step=(gw+1)*scale;
  const first=Math.max(0,Math.floor((left-x)/step)),last=Math.min(text.length,Math.ceil((right-x)/step));
  for(let n=first;n<last;n++){
   const glyph=font[text[n]]??font["?"];
   for(let yy=0;yy<gh;yy++){
    const bits=glyph[yy];
    for(let xx=0;xx<gw;xx++)if(bits&(1<<(gw-xx-1))){
     const px=x+n*step+xx*scale,py=y+yy*scale;
     const a=Math.max(left,px),b=Math.min(right,px+scale);
     if(b>a)this.rect(a,py,b-a,scale,c);
    }
   }
  }
 }
 xpm():string{
  const rows:string[]=[];let used=0;
  for(let y=0;y<this.height;y++){let s="";for(let x=0;x<this.width;x++){
   const k=this.pixels[y*this.width+x];used|=1<<k;s+=symbols[k];
  }rows.push(s);}
  const colors=palette.flatMap((c,i)=>used&(1<<i)?[symbols[i]+" c "+c]:[]);
  return ["! XPM2",this.width+" "+this.height+" "+colors.length+" 1",...colors,...rows].join("\n");
 }
}
export const miniWidth=(s:string)=>Math.max(0,s.length*4-1);
export const center=(s:string,w:number)=>Math.floor((w-miniWidth(s))/2);
