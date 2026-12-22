import {useRef} from 'react';

export function nextSwipeTab(tabs, active, dx, dy, elapsed) {
    if (Math.abs(dx)<65 || Math.abs(dx)<Math.abs(dy)*1.6 || elapsed>900) return null;
    const index=tabs.indexOf(active);
    return index<0?null:tabs[index+(dx<0?1:-1)]??null;
}

// Touch only: leave mouse, keyboard, vertical scrolling and native edge gestures alone.
export function useTabSwipe(tabs, active, select, enabled=true) {
    const start=useRef(null);
    return {
        onTouchStart(e) {
            start.current=null;
            if(!enabled||e.touches.length!==1||e.defaultPrevented)return;
            const t=e.touches[0];
            if(t.clientX<24||t.clientX>window.innerWidth-24)return;
            const target=e.target;
            if(target.closest('button,a,input,select,textarea,label,summary,[role="button"],[contenteditable],canvas,svg,[data-no-swipe]'))return;
            for(let el=target;el&&el!==e.currentTarget;el=el.parentElement){
                if(el.scrollWidth>el.clientWidth+2&&/auto|scroll/.test(getComputedStyle(el).overflowX))return;
            }
            start.current={x:t.clientX,y:t.clientY,id:t.identifier,time:Date.now()};
        },
        onTouchMove(e){if(e.touches.length!==1)start.current=null;},
        onTouchCancel(){start.current=null;},
        onTouchEnd(e){
            const s=start.current;start.current=null;
            if(!enabled||!s||e.defaultPrevented)return;
            const t=Array.from(e.changedTouches).find(t=>t.identifier===s.id);
            if(!t)return;
            const next=nextSwipeTab(tabs,active,t.clientX-s.x,t.clientY-s.y,Date.now()-s.time);
            if(next!==null)select(next);
        }
    };
}
