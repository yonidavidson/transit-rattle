// A worker gets a fresh instance for each scan. JS has no pointer arguments.
// All buffers stay owned by Rust. Get views again after a call that may grow memory.
#[path="../build/bls.rs"] mod bls;
use std::cell::RefCell;
struct Lab { t:Vec<f64>, y:Vec<f64>, ds:Vec<f64>, out:Vec<f64> }
thread_local! { static LAB:RefCell<Lab> = const { RefCell::new(Lab{ t:Vec::new(),y:Vec::new(),ds:Vec::new(),out:Vec::new() }) }; }
#[no_mangle]
pub extern "C" fn prepare(n:usize,d:usize,count:usize)->u32 {
    if n>1000000 || d>32 || count>1000000 || n<6 || count==0 || d==0 {return 0;}
    LAB.with(|cell| *cell.borrow_mut()=Lab{t:vec![0.;n],y:vec![0.;n],ds:vec![0.;d],out:vec![0.;6*count]});
    1
}
#[no_mangle]
pub extern "C" fn buffer(i:u32)->*mut f64 {
    LAB.with(|cell| {let mut l=cell.borrow_mut();match i{0=>l.t.as_mut_ptr(),1=>l.y.as_mut_ptr(),2=>l.ds.as_mut_ptr(),_=>l.out.as_mut_ptr()}})
}
#[no_mangle]
pub extern "C" fn compute(lo:f64,hi:f64,bins:usize,start:usize,end:usize)->u32 {
    LAB.with(|cell| {
        let Lab{t,y,ds,out}=&mut *cell.borrow_mut();
        let count=out.len()/6;
        if start>=end || end>count {return 0;}
        bls::scan(t,y,ds,lo,hi,count,bins,start,end,&mut out[6*start..6*end]) as u32
    })
}
#[no_mangle]
pub extern "C" fn winner()->usize { LAB.with(|cell| bls::peak(&cell.borrow().out)) }
#[no_mangle]
pub extern "C" fn exclude(t:f64,p:f64,e:f64,d:f64)->u32 { bls::masked(t,p,e,d,1.6) as u32 }
