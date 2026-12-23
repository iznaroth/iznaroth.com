import '../../../index.css';

import {React,  useState, useEffect } from 'react';
import EmptyList from '../../blog/EmptyList';
import BlogList from '../../blog/BlogList';
import Header from '../../blog/Header';
import SearchBar from '../../blog/SearchBar';



const DtwwAppLanding = () => {

  // function to get selected blog content

  return (
    <div className='worldwell min-h-screen cursor-drawnhand' style={{'backgroundImage': 'url(../../terrain_bg_tile.png)'}}>
      {/* */}

      


      <section id="logo" className="wwlogo">
        <img
            className="m-auto lg:w-2/5 md:w-3/5 sm:w-4/5"
            alt="Down the Worldwell"
            src="../../dtww.png"
            />
      </section>

      <section id="navbar" className="">
        <div className="navbar wwnavbar">
            <a href="/">
            <img
                className=""
                alt="return home"
                src="../../back_button.png"
                />
            </a>
            <a href="/dtww/system" class><img src="../../system.png"/></a>
            <a href="/dtww/dornn"><img src="../../world.png"/></a>
            <a href="/dtww/character-creation"><img src="../../char.png"/></a>
            <a href="/dtww/assembly"><img src="../../assembly.png"/></a>
        </div>
      </section>

      <div className="dark-background ">
         <div className="mid-border">
            <div className="inner-border">
                <img className="corner-decoration corner-left-top" src="../../corner-decoration.png"></img>
                <img className="corner-decoration corner-right-top" src="../../corner-decoration.png"></img>
                <img className="corner-decoration corner-right-bottom" src="../../corner-decoration.png"></img>
                <img className="corner-decoration corner-left-bottom" src="../../corner-decoration.png"></img>
                <img className="vertical-decoration top" src="../../horizontally-centered-vertical-decoration.png"></img>
                <img className="vertical-decoration bottom" src="../../horizontally-centered-vertical-decoration.png"></img>

                <div className="container">
                    <div style={{display: 'flex'}}>
                        <div style={{height: '40vh', margin: '20px'}}>
                            <img style={{maxHeight: '100%'}} src="../../species_frame_II.png"></img>
                            <p className='midland' style={{textAlign: 'center', fontSize: '24px'}}>~ Persona ~</p>
                        </div> 
                    </div>
                </div>
            </div>
      </div>
    </div>
      <div className='blog-footer' />
      <div className='blog-footer copynotice' >©2022 - 2025 iznaroth | All Rights Reserved</div>
      <div className='blog-footer' />
    </div>

    
    
  );
};
export default DtwwAppLanding;