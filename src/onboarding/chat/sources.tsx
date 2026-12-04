import React, { useState } from 'react';
import { Image, View } from 'react-native';

import { Img } from '../../ds';
import { T } from './type';

/** One web page the agent read */
export type ResearchSource = { id: number; title: string; domain: string };

/** 807 of them, made up from the kinds of pages a fund research run reads, spread across the sites it reads them on */
export const researchSources: ResearchSource[] = (() => {
  const sites: { domain: string; pages: string[] }[] = [
    { domain: 'hdfc.co.in', pages: ['%@ direct growth - NAV', '%@ - monthly portfolio', '%@ - scheme factsheet'] },
    { domain: 'cbinsights.com', pages: ['Friday, Jan CBInsights.com', 'State of fintech: India Q4', 'Asset managers to watch'] },
    { domain: 'valueresearchonline.com', pages: ['%@ - fund review', '%@ - risk and return', 'Best midcap funds this year'] },
    { domain: 'morningstar.in', pages: ['%@ - Morningstar rating', '%@ - portfolio holdings', 'Fund flows: January'] },
    { domain: 'amfiindia.com', pages: ['Monthly AAUM disclosure', '%@ - NAV history', 'Industry SIP book, January'] },
    { domain: 'sebi.gov.in', pages: ['Mutual fund categorisation circular', 'Total expense ratio norms', 'Riskometer guidelines'] },
    { domain: 'moneycontrol.com', pages: ['%@ - performance', 'Midcaps rally as FIIs return', '%@ - peer comparison'] },
    { domain: 'economictimes.indiatimes.com', pages: ['Smallcap valuations stretched?', '%@ sees record inflows', 'SIP flows hit new high'] },
    { domain: 'livemint.com', pages: ['How to read a factsheet', 'Midcap funds: what to expect', '%@ manager interview'] },
    { domain: 'nseindia.com', pages: ['Nifty Midcap 150 - TRI', 'Index rebalancing notice', 'Market turnover, January'] },
    { domain: 'bseindia.com', pages: ['S&P BSE Midcap - factsheet', 'Sectoral indices, January', 'Corporate actions'] },
    { domain: 'rbi.org.in', pages: ['Monetary policy statement', 'Bulletin: liquidity conditions', 'Inflation expectations survey'] },
    { domain: 'business-standard.com', pages: ['%@ trims banking exposure', 'Fund houses bet on capex', 'Midcap earnings season'] },
    { domain: 'reuters.com', pages: ['India equities: foreign flows', 'Rupee steadies ahead of policy', 'Asia markets wrap'] },
    { domain: 'bloomberg.com', pages: ["India's mutual fund boom", 'Midcap premium widens', 'Emerging market flows'] },
    { domain: 'icicipruamc.com', pages: ['%@ - scheme information document', 'Market outlook, January', 'Equity valuation index'] },
    { domain: 'sbimf.com', pages: ['%@ - key information memorandum', 'Monthly fund factsheet', 'Debt market update'] },
    { domain: 'axismf.com', pages: ['%@ - portfolio disclosure', 'Equity market outlook', 'Fixed income outlook'] },
    { domain: 'kotakmf.com', pages: ['%@ - riskometer', 'Market pulse, January', 'Kotak midcap strategy note'] },
    { domain: 'crisil.com', pages: ['Mutual fund ranking, December', '%@ - CRISIL rank', 'Industry AUM outlook'] },
    { domain: 'tickertape.in', pages: ['%@ - holdings analysis', 'Midcap screener', 'Sector allocation trends'] },
    { domain: 'groww.in', pages: ['%@ - returns calculator', '%@ - expense ratio', 'Top rated midcap funds'] },
    { domain: 'niftyindices.com', pages: ['Nifty Midcap 150 methodology', 'Index dashboard, January', 'Factor index returns'] },
    { domain: 'ft.com', pages: ['Indian stocks lure global funds', "Valuations test India's rally", 'Asset management outlook'] },
  ];
  const funds = [
    'HDFC Midcap fund', 'Kotak Emerging Equity', 'Axis Midcap fund', 'SBI Magnum Midcap', 'Nippon India Growth',
    'Motilal Oswal Midcap', 'ICICI Pru Midcap', 'PGIM Midcap Opportunities', 'Edelweiss Midcap', 'DSP Midcap',
  ];
  return Array.from({ length: 807 }, (_, i) => {
    const across = Math.floor(i / sites.length);
    const site = sites[(i * 7 + across) % sites.length];
    const page = site.pages[across % site.pages.length];
    const title = page.includes('%@') ? page.replace('%@', funds[Math.floor(i / 3) % funds.length]) : page;
    return { id: i, title, domain: site.domain };
  });
})();

/**
 * A source's site logo, 17 × 17 (or drawn smaller, at `size`). HDFC's comes with the app; the rest are fetched
 * from the site's favicon, with the site's initial standing in until it arrives.
 */
export function SourceLogo({ domain, size = 17 }: { domain: string; size?: number }) {
  const [arrived, setArrived] = useState<string | null>(null);
  const k = size / 17;
  return (
    <View style={{ width: size, height: size, borderRadius: 3 * k, overflow: 'hidden' }}>
      {domain === 'hdfc.co.in' ? (
        <Img name="ResearchHDFC" width={size} height={size} />
      ) : (
        <>
          {arrived === domain ? null : (
            <View style={{ width: size, height: size, backgroundColor: 'rgba(0,0,0,0.06)', alignItems: 'center', justifyContent: 'center' }}>
              <T face="walsheimMedium" size={10 * k} color="rgba(0,0,0,0.5)">
                {domain.slice(0, 1).toUpperCase()}
              </T>
            </View>
          )}
          <Image
            source={{ uri: `https://www.google.com/s2/favicons?domain=${domain}&sz=64` }}
            fadeDuration={0}
            onLoad={() => setArrived(domain)}
            style={{ position: 'absolute', left: 0, top: 0, width: size, height: size }}
          />
        </>
      )}
    </View>
  );
}
