import * as d3 from 'd3';

export class BarChartRace {
  container: HTMLElement;
  width: number;
  height: number;
  margin: { top: number; right: number; bottom: number; left: number };
  updateInterval: number;
  rankDuration: number;
  maxItems: number;
  
  innerWidth: number;
  innerHeight: number;

  svg: d3.Selection<SVGSVGElement, unknown, null, undefined> | any;
  g: any;
  xScaleLinear: d3.ScaleLinear<number, number>;
  xScaleLog: d3.ScaleLogarithmic<number, number>;
  isLogScale: boolean = false;
  yScale: d3.ScaleBand<number>;
  xAxisG: any;
  barsGroup: any;
  labelsGroup: any;
  valuesGroup: any;
  ghostsGroup: any;
  annotationsGroup: any;
  particlesGroup: any;
  history: any[][] = [];
  lagCount: number;

  constructor(container: HTMLElement | string, options: any = {}) {
    this.container = typeof container === 'string' ? (document.querySelector(container) as HTMLElement) : container;
    this.width = options.width || 800;
    this.height = options.height || 600;
    this.margin = options.margin || { top: 40, right: 60, bottom: 40, left: 80 };
    this.updateInterval = options.updateInterval || 2000;
    this.rankDuration = options.rankDuration || 500;
    this.maxItems = options.maxItems || 10;
    this.lagCount = options.lagCount || 1;
    
    this.innerWidth = this.width - this.margin.left - this.margin.right;
    this.innerHeight = this.height - this.margin.top - this.margin.bottom;

    // Fixed dummy initialization for TS
    this.xScaleLinear = d3.scaleLinear();
    this.xScaleLog = d3.scaleLog();
    this.yScale = d3.scaleBand();

    this.init();
  }

  init() {
    // 1. Setup SVG & Container
    this.svg = d3.select(this.container)
      .append('svg')
      .attr('width', this.width)
      .attr('height', this.height)
      .attr('viewBox', `0 0 ${this.width} ${this.height}`)
      .attr('style', 'max-width: 100%; height: auto;');

    this.g = this.svg.append('g')
      .attr('transform', `translate(${this.margin.left},${this.margin.top})`);

    // 2. Setup Scales
    this.xScaleLinear = d3.scaleLinear().range([0, this.innerWidth]);
    this.xScaleLog = d3.scaleLog().range([0, this.innerWidth]).base(10);
    
    this.yScale = d3.scaleBand<number>()
      .range([0, this.innerHeight])
      .padding(0.15); // Gives some space between bars

    // 3. Setup Axes & Groups
    this.xAxisG = this.g.append('g')
      .attr('class', 'x-axis')
      .attr('transform', `translate(0,0)`);

    // Grouping layers to maintain z-index order (elements appended last draw on top)
    this.ghostsGroup = this.g.append('g').attr('class', 'ghosts');
    this.barsGroup = this.g.append('g').attr('class', 'bars');
    this.labelsGroup = this.g.append('g').attr('class', 'labels');
    this.valuesGroup = this.g.append('g').attr('class', 'values');
    this.particlesGroup = this.g.append('g').attr('class', 'particles').style('pointer-events', 'none');
    
    // Annotations must be appended absolutely last so they sit on top of everything else
    this.annotationsGroup = this.g.append('g').attr('class', 'annotations');
  }

  rank(data: any[]) {
    return [...data]
      .sort((a, b) => b.value - a.value)
      .map((d, i) => ({ ...d, rank: i }))
      .filter(d => d.rank < this.maxItems);
  }

  toggleScale() {
    this.isLogScale = !this.isLogScale;
  }

  // Get active scale
  get xScale() {
    return this.isLogScale ? this.xScaleLog : this.xScaleLinear;
  }

  update(rawData: any[]) {
    const data = this.rank(rawData);

    const prevDataMap = new Map();
    if (this.history.length > 0) {
      this.history[this.history.length - 1].forEach((d: any) => {
        prevDataMap.set(d.symbol, d.value);
      });
    }

    data.forEach((d: any) => {
      const prev = prevDataMap.get(d.symbol);
      if (prev) {
        // Delta for News Flash
        const delta = (d.value - prev.value) / prev.value;
        if (delta > 0.10) {
          d.isFlash = true;
          d.news = this._getRandomNews();
          d.flashColor = '#fbbf24';
        } else if (delta < -0.10) {
          d.isFlash = true;
          d.news = this._getRandomBadNews();
          d.flashColor = '#ef4444';
        }

        // Rank change for Particles (lower numerical rank means it moved up the chart)
        if (d.rank < prev.rank) {
          d.didRankUp = true;
          this._emitParticles(d);
        }
      }
    });

    this.history.push(data);
    if (this.history.length > this.lagCount + 1) {
      this.history.shift();
    }
    const ghostData = this.history[0];

    // Update scale domains
    if (this.isLogScale) {
       // Log scales cannot cross or start at 0. Find the minimum non-zero value, or default to 1
       const minVal = d3.min(data, d => d.value) || 1;
       this.xScaleLog.domain([Math.max(1, minVal * 0.5), (d3.max(data, d => d.value) as number) * 1.05]);
    } else {
       this.xScaleLinear.domain([0, (d3.max(data, d => d.value) as number) * 1.05]); 
    }
    
    this.yScale.domain(d3.range(this.maxItems));

    // Update X-Axis (Linear transition matching the data stream)
    const xAxis = d3.axisTop(this.xScale)
      .ticks(this.isLogScale ? 3 : 5)
      .tickSize(-this.innerHeight)
      .tickFormat((domainValue: d3.NumberValue) => {
          const val = domainValue.valueOf();
          // For log scales, we only want to show major ticks nicely
          if (this.isLogScale && !Number.isInteger(Math.log10(val))) return '';
          if (val >= 1000) return d3.format('$,.0k')(val);
          return d3.format('$,.0f')(val);
      });

    this.xAxisG
      .transition('axis')
      .duration(this.updateInterval)
      .ease(d3.easeLinear)
      .call(xAxis)
      .selectAll('.tick line')
      .attr('stroke-opacity', 0.2)
      .attr('stroke-dasharray', '2,2')
      .attr('stroke', '#a0aec0'); // softer ticks
      
    this.xAxisG.select('.domain').remove();
    this.xAxisG.selectAll('.tick text')
      .attr('fill', '#cbd5e1')
      .style('font-size', '12px');

    // Make sure SVG has overflow visible so tooltips don't clip at the right edge
    this.svg.style('overflow', 'visible');

    // 0. UPDATE GHOST TRACES
    this.ghostsGroup.selectAll('.ghost-bar')
      .data(ghostData, (d: any) => d.symbol)
      .join(
        (enter: any) => enter.append('rect')
          .attr('class', 'ghost-bar')
          .attr('x', 0)
          .attr('y', this.innerHeight + 50) 
          .attr('width', (d: any) => this.xScale(d.value))
          .attr('height', this.yScale.bandwidth())
          .attr('fill', (d: any) => d.color || '#3b82f6')
          .attr('opacity', 0.25)
          .attr('rx', 4)
          .call((enter: any) => this._applyTransitions(enter)),
        (update: any) => update
          .call((update: any) => this._applyTransitions(update)),
        (exit: any) => exit
          .call((exit: any) => exit
            .transition('pos')
            .duration(this.rankDuration)
            .ease(d3.easeCubicInOut)
            .attr('y', this.innerHeight + 50)
            .remove())
      );

    // 1. UPDATE BARS
    this.barsGroup.selectAll('.bar')
      .data(data, (d: any) => d.symbol)
      .join(
        (enter: any) => enter.append('rect')
          .attr('class', 'bar')
          .attr('x', 0)
          .attr('y', this.innerHeight + 50) 
          .attr('width', (d: any) => this.xScale(d.value))
          .attr('height', this.yScale.bandwidth())
          .attr('fill', (d: any) => d.color || '#3b82f6')
          .attr('rx', 4)
          .call((enter: any) => this._applyTransitions(enter))
          .call((enter: any) => enter.each(function(this: SVGElement, d: any) {
             if (d.isFlash) {
               d3.select(this)
                 .attr('fill', '#ffffff')
                 .transition('flash')
                 .duration(1000)
                 .attr('fill', d.color || '#3b82f6');
             }
          })),
        (update: any) => update
          .attr('fill', (d: any) => d.color || '#3b82f6')
          .call((update: any) => this._applyTransitions(update))
          .call((update: any) => update.each(function(this: SVGElement, d: any) {
             if (d.isFlash) {
               d3.select(this)
                 .interrupt('flash')
                 .attr('fill', '#ffffff')
                 .transition('flash')
                 .duration(1000)
                 .attr('fill', d.color || '#3b82f6');
             }
          })),
        (exit: any) => exit
          .call((exit: any) => exit
            .transition('pos')
            .duration(this.rankDuration)
            .ease(d3.easeCubicInOut)
            .attr('y', this.innerHeight + 50)
            .remove())
      );

    // 2. UPDATE LABELS (Asset Symbols)
    this.labelsGroup.selectAll('.label')
      .data(data, (d: any) => d.symbol)
      .join(
        (enter: any) => enter.append('text')
          .attr('class', 'label')
          .attr('x', -10)
          .attr('y', this.innerHeight + 50 + this.yScale.bandwidth() / 2)
          .attr('dy', '0.32em')
          .attr('text-anchor', 'end')
          .text((d: any) => d.symbol)
          .style('font-family', 'Inter, sans-serif')
          .style('font-size', '14px')
          .style('font-weight', '600')
          .style('fill', '#f8fafc')
          .call((enter: any) => this._applyTransitions(enter, true)),
        (update: any) => update
          .call((update: any) => this._applyTransitions(update, true)),
        (exit: any) => exit
          .call((exit: any) => exit
            .transition('pos')
            .duration(this.rankDuration)
            .ease(d3.easeCubicInOut)
            .attr('y', this.innerHeight + 50 + this.yScale.bandwidth() / 2)
            .remove())
      );

    // 3. UPDATE VALUES (Numbers with attrTween)
    this.valuesGroup.selectAll('.value')
      .data(data, (d: any) => d.symbol)
      .join(
        (enter: any) => enter.append('text')
          .attr('class', 'value')
          .attr('x', (d: any) => this.xScale(d.value) + 8)
          .attr('y', this.innerHeight + 50 + this.yScale.bandwidth() / 2)
          .attr('dy', '0.32em')
          .style('font-family', 'Inter, sans-serif')
          .style('font-size', '13px')
          .style('font-weight', '500')
          .style('fill', '#94a3b8')
          .text((d: any) => d3.format('$,.0f')(d.value))
          .call((enter: any) => this._applyValueTransitions(enter)),
        (update: any) => update
          .call((update: any) => this._applyValueTransitions(update)),
        (exit: any) => exit
          .call((exit: any) => exit
            .transition('pos')
            .duration(this.rankDuration)
            .ease(d3.easeCubicInOut)
            .attr('y', this.innerHeight + 50 + this.yScale.bandwidth() / 2)
            .remove())
      );

    // 4. UPDATE ANNOTATIONS (News Flash Tooltips)
    this.annotationsGroup.selectAll('.annotation')
      .data(data.filter((d: any) => d.isFlash), (d: any) => d.symbol)
      .join(
        (enter: any) => {
          const g = enter.append('g')
            .attr('class', 'annotation')
            .attr('transform', (d: any) => `translate(${this.xScale(d.value) + 60}, ${this.yScale(d.rank)! + this.yScale.bandwidth() / 2 - 15})`)
            .attr('opacity', 0);

          g.append('foreignObject')
            .attr('width', 200)
            .attr('height', 40)
            .html((d: any) => `
              <div style="background: ${d.flashColor}; color: ${d.flashColor === '#fbbf24' ? '#000' : '#fff'}; padding: 4px 8px; border-radius: 4px; font-size: 11px; font-family: Inter, sans-serif; font-weight: bold; display: inline-block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; box-shadow: 0 4px 6px rgba(0,0,0,0.3);">
                ⚡ ${d.news}
              </div>
            `);

          g.transition('fade')
            .duration(300)
            .attr('opacity', 1);

          return g;
        },
        (update: any) => {
          update.select('foreignObject').html((d: any) => `
            <div style="background: ${d.flashColor}; color: ${d.flashColor === '#fbbf24' ? '#000' : '#fff'}; padding: 4px 8px; border-radius: 4px; font-size: 11px; font-family: Inter, sans-serif; font-weight: bold; display: inline-block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; box-shadow: 0 4px 6px rgba(0,0,0,0.3);">
              ⚡ ${d.news}
            </div>
          `);
          
          update.transition('pos')
            .duration(this.updateInterval)
            .ease(d3.easeLinear)
            .attr('transform', (d: any) => `translate(${this.xScale(d.value) + 60}, ${this.yScale(d.rank)! + this.yScale.bandwidth() / 2 - 15})`);
            
          return update;
        },
        (exit: any) => exit
          .transition('fade')
          .duration(300)
          .attr('opacity', 0)
          .remove()
      );
  }

  _emitParticles(d: any) {
    // Generate 5-10 particles at the trailing edge/body of the bar
    const numParticles = 5 + Math.floor(Math.random() * 5);
    const yCenter = this.yScale(d.rank)! + this.yScale.bandwidth() / 2;
    const xBase = Math.max(0, this.xScale(d.value) - 50); // spawn slightly behind the tip
    
    for (let i = 0; i < numParticles; i++) {
        // Randomize starting Y position slightly relative to bar center
        const startY = yCenter + (Math.random() - 0.5) * this.yScale.bandwidth();
        
        this.particlesGroup.append('circle')
            .attr('cx', xBase)
            .attr('cy', startY)
            .attr('r', 2 + Math.random() * 3) // Radius 2-5
            .attr('fill', d.color || '#fff')
            .attr('opacity', 0.8)
            .transition('shoot')
            .duration(1000 + Math.random() * 500)
            .ease(d3.easeCubicOut)
            // Shoot backwards (left) and expand outwards
            .attr('cx', xBase - 150 - Math.random() * 100)
            .attr('cy', startY + (Math.random() - 0.5) * 40)
            .attr('r', 0)
            .attr('opacity', 0)
            .remove();
    }
  }

  _applyTransitions(selection: any, isText: boolean = false) {
    const yOffset = isText ? this.yScale.bandwidth() / 2 : 0;

    selection.transition('pos')
      .duration(this.rankDuration)
      .ease(d3.easeCubicInOut)
      .attr('y', (d: any) => this.yScale(d.rank)! + yOffset);

    if (!isText) {
      selection.transition('width')
        .duration(this.updateInterval)
        .ease(d3.easeLinear)
        .attr('width', (d: any) => this.xScale(d.value));
    }
  }

  _applyValueTransitions(selection: any) {
    selection.transition('pos')
      .duration(this.rankDuration)
      .ease(d3.easeCubicInOut)
      .attr('y', (d: any) => this.yScale(d.rank)! + this.yScale.bandwidth() / 2);

    selection.transition('val')
      .duration(this.updateInterval)
      .ease(d3.easeLinear)
      .attr('x', (d: any) => this.xScale(d.value) + 8)
      .tween('text', function(this: SVGTextElement, d: any) {
        const node = this;
        const currentText = node.textContent?.replace(/[$,]/g, '') || '0';
        const currentVal = parseFloat(currentText) || 0;
        
        const i = d3.interpolateNumber(currentVal, d.value);
        return function(t: number) {
          node.textContent = d3.format('$,.0f')(i(t));
        };
      });
  }

  _getRandomNews() {
    const news = [
      "ETF Approval Rumors",
      "Whale Accumulation",
      "Major Protocol Upgrade",
      "Institutional Adoption",
      "New ATH Imminent",
      "Mainnet Launch Scheduled"
    ];
    return news[Math.floor(Math.random() * news.length)];
  }

  _getRandomBadNews() {
    const news = [
      "Regulatory Crackdown",
      "Exchange Hack Rumors",
      "Massive Sell-off",
      "Network Congestion",
      "Founder Steps Down",
      "Security Vulnerability"
    ];
    return news[Math.floor(Math.random() * news.length)];
  }
}
