import '../../../index.css';
import '../dtww.css';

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

      

      <section id="navbar" className="">
        <div className="navbar wwnavbar navbarOverride" style={{paddingTop: '6vh'}}>
            <a href="/">
            <img
                className=""
                alt="return home"
                src="../../back_button.png"
                style={{maxHeight: '2.5em'}}
            />
            </a>
            <a href="/">
            <img
                className=""
                alt="help"
                src="../../help.png"
                style={{maxHeight: '2.5em'}}
                />
            </a>
        </div>
      </section>
      <div className="dark-background">
        <img src="../../dtww_app_banner_closed_blackbase.png" class="app-crest-closed"></img>
         <div className="mid-border">
            <div className="inner-border">
                <img className="corner-decoration corner-left-top" src="../../corner-decoration.png"></img>
                <img className="corner-decoration corner-right-top" src="../../corner-decoration.png"></img>
                <img className="corner-decoration corner-right-bottom" src="../../corner-decoration.png"></img>
                <img className="corner-decoration corner-left-bottom" src="../../corner-decoration.png"></img>
                <img className="vertical-decoration bottom" src="../../horizontally-centered-vertical-decoration.png"></img>

                <div>
                    <div style={{display: 'flex', flexWrap: 'wrap', justifyContent: 'center', maxWidth: '90vw', marginTop: '12vh', marginLeft: 'auto', marginRight: 'auto', marginBottom: '4vh'}}>
                        <div class="subapp-icon-big">
                            <img src="../../cardolitha.png"></img>
                            <p className='manufacturing-consent-regular' >Codex Cardolitha</p>
                        </div> 
                        <div class="subapp-icon-big">
                            <img src="../../species_frame_II.png"></img>
                            <p className='manufacturing-consent-regular' >Personas</p>
                        </div> 
                        <div class="subapp-icon-big">
                            <img src="../../metalogic.png"></img>
                            <p className='manufacturing-consent-regular'>Metalogic</p>
                        </div> 
                        <div class="subapp-icon-big">
                            <img src="../../well_explore.png"></img>
                            <p className='manufacturing-consent-regular'>Travels</p>
                        </div> 
                        <div class="subapp-icon-big">
                            <img src="../../world_cover_scrappy.png"></img>
                            <p className='manufacturing-consent-regular' >Storyteller's Desk</p>
                        </div> 
                        <div class="subapp-icon-big">
                            <img src="../../codices.png"></img>
                            <p className='manufacturing-consent-regular'>Foreign Codices</p>
                        </div> 
                    </div>
                </div>
            </div>
      </div>
    </div>
    <div style={{minHeight: '80vh', display: 'flex', margin: '0 3vw'}}>
        <div class="nine-slice-box">
            <img class="left-abs-header" src="../../news_updates.png"></img>
        </div>
        <div class="nine-slice-box">
            <img class="right-abs-header" src="../../session_data_cut.png"></img>
        </div>
    </div>
    <div className='blog-footer copynotice' >© 2022 - 2027 iznaroth | All Rights Reserved</div>
    <div className='blog-footer' />
</div>

    
    
  );
};
export default DtwwAppLanding;