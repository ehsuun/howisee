#version 300 es
precision highp int;
precision highp float;
precision highp isampler2D;

// Signed Q12. Grid is generated once from the seed's LCG stream. Integer
// texelFetch avoids hardware interpolation, trigonometry and float rounding.
uniform isampler2D uGrid;
uniform isampler2D uSine;
uniform uint uSeed;
uniform int uStep;
uniform int uMid;
uniform int uPhase;
layout(location=0) out int value;

int lookup(int x,int y) {
  uint delta = uSeed - 23u;
  ivec2 shift=ivec2(int(delta & 127u),int((delta >> 7u) & 127u));
  return texelFetch(uGrid,(ivec2(x,y)+shift)&ivec2(127),0).r;
}
int easeQ(int t){
  return (((t*t)>>12)*(12288-2*t))>>12;
}
int blendQ(int a,int b,int f){
  return a+(((b-a)*f)>>12);
}
int field(int x,int y){
  int i=x>>12, j=y>>12, s=easeQ(x&4095), t=easeQ(y&4095);
  return blendQ(blendQ(lookup(i,j),lookup(i+1,j),s),
                blendQ(lookup(i,j+1),lookup(i+1,j+1),s),t);
}
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy)-ivec2(uMid);
  int x=(p.x*uStep)>>8, y=(p.y*uStep)>>8;
  int u=x+((266*field(5*x+uPhase,5*y))>>12);
  int v=y+((225*field(5*x,5*y+32768+uPhase))>>12);
  int ridge=field(10*u,13*v)+((2130*field(21*u,24*v))>>12);
  int angle=8*ridge+2*field(32*u,32*v);
  int index=((angle*652)>>12)&4095;
  int fiber=texelFetch(uSine,ivec2(index&255,index>>8),0).r;
  int fine=field(60*u,58*v)+((2949*field(103*x,103*y))>>12);
  value=(1802*ridge+2089*fiber+2335*fine)>>12;
}
