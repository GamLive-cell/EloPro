import { Directive, ElementRef, booleanAttribute, inject, input, output } from '@angular/core';

export type TabStep = -1 | 1;

const interactive = 'input, select, textarea, label, [contenteditable], nav, dialog, [role="dialog"], [role="listbox"]';
const minimumDistance = 64;

@Directive({
  selector: '[eloTabSwipe]',
  host: {
    '(touchstart)': 'begin($event)',
    '(touchmove)': 'track($event)',
    '(touchend)': 'finish($event)',
    '(touchcancel)': 'clear()',
  },
})
export class MobileTabSwipe {
  readonly enabled = input(true, {alias:'eloTabSwipe', transform:booleanAttribute});
  readonly tabSwipe = output<TabStep>();
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly mobile = window.matchMedia('(max-width: 1023px)');
  private start?: {id:number; x:number; y:number; scrollY:number};

  protected begin(event:TouchEvent) {
    this.clear();
    if(!this.enabled()||!this.mobile.matches||event.touches.length!==1||!(event.target instanceof Element))return;
    if(event.target.closest(interactive)||this.inHorizontalScroller(event.target))return;
    const touch=event.touches[0];
    this.start={id:touch.identifier,x:touch.clientX,y:touch.clientY,scrollY:window.scrollY};
  }

  protected track(event:TouchEvent) {
    if(!this.start)return;
    const touch=event.touches[0];
    if(event.touches.length!==1||touch.identifier!==this.start.id){this.clear();return;}
    const x=Math.abs(touch.clientX-this.start.x);
    const y=Math.abs(touch.clientY-this.start.y);
    if(y>=18&&y>x)this.clear();
  }

  protected finish(event:TouchEvent) {
    const start=this.start;
    this.clear();
    if(!start||!this.enabled()||!this.mobile.matches||event.touches.length)return;
    const touch=Array.from(event.changedTouches).find(point=>point.identifier===start.id);
    if(!touch||Math.abs(window.scrollY-start.scrollY)>12)return;
    const x=touch.clientX-start.x;
    const y=touch.clientY-start.y;
    if(Math.abs(x)<Math.max(minimumDistance,Math.abs(y)*1.6))return;
    if(event.cancelable)event.preventDefault();
    this.tabSwipe.emit(x<0?1:-1);
  }

  protected clear(){this.start=undefined;}

  private inHorizontalScroller(target:Element):boolean {
    for(let element:Element|null=target;element&&element!==this.host;element=element.parentElement){
      if(element.scrollWidth>element.clientWidth+2&&/^(auto|scroll)$/.test(getComputedStyle(element).overflowX))return true;
    }
    return false;
  }
}
