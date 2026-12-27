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
            className="m-auto lg:w-3/6 md:w-4/5 sm:w-4/5"
            alt="Down the Worldwell"
            src="../../dtww.png"
            />
      </section>

      <section id="navbar" className="">
        <div className="navbar wwnavbar navbarOverride">
            <a href="/">
            <img
                className=""
                alt="return home"
                src="../../back_button.png"
                />
            </a>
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
                    <div style={{display: 'flex', flexWrap: 'wrap', justifyContent: 'center', marginTop: '10vh'}}>
                        <div style={{height: '55vh', margin: '20px',  flexBasis: '25%', minWidth: 0}}>
                            <img style={{maxHeight: '100%', margin: 'auto'}} src="../../species_frame_II.png"></img>
                            <p className='manufacturing-consent-regular' style={{textAlign: 'center', fontSize: '32px', color: 'white'}}>Codex Cardolitha</p>
                        </div> 
                        <div style={{height: '55vh', margin: '20px',  flexBasis: '25%', minWidth: 0}}>
                            <img style={{maxHeight: '100%', margin: 'auto'}} src="../../species_frame_II.png"></img>
                            <p className='manufacturing-consent-regular' style={{textAlign: 'center', fontSize: '32px', color: 'white'}}>Personas</p>
                        </div> 
                        <div style={{height: '55vh', margin: '20px',  flexBasis: '25%', minWidth: 0}}>
                            <img style={{maxHeight: '100%', margin: 'auto'}} src="../../species_frame_II.png"></img>
                            <p className='manufacturing-consent-regular' style={{textAlign: 'center', fontSize: '32px', color: 'white'}}>Harral Metalogic</p>
                        </div> 
                        <div style={{height: '40vh', margin: '20px',  flexBasis: '25%', minWidth: 0}}>
                            <img style={{maxHeight: '100%', margin: 'auto'}} src="../../species_frame_II.png"></img>
                            <p className='midland' style={{textAlign: 'center', fontSize: '24px'}}>~ Travels ~</p>
                        </div> 
                        <div style={{height: '40vh', margin: '20px', flexBasis: '25%', minWidth: 0}}>
                            <img style={{maxHeight: '100%', margin: 'auto'}} src="../../species_frame_II.png"></img>
                            <p className='midland' style={{textAlign: 'center', fontSize: '24px'}}>~ Storyteller's Desk ~</p>
                        </div> 
                        <div style={{height: '40vh', margin: '20px', flexBasis: '25%', minWidth: 0}}>
                            <img style={{maxHeight: '100%', margin: 'auto'}} src="../../species_frame_II.png"></img>
                            <p className='midland' style={{textAlign: 'center', fontSize: '24px'}}>~ Foreign Codices ~</p>
                        </div> 
                    </div>
                    <div style={{minHeight: '100vh'}}>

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