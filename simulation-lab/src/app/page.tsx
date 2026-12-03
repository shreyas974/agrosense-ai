'use client';
import dynamic from 'next/dynamic';
const Lab=dynamic(()=>import('../simulation/Lab'),{ssr:false,loading:()=> <main className="loading">Opening the simulation lab…</main>});
export default function Page(){return <Lab/>}
