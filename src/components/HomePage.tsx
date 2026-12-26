'use client';
import React from 'react';
import { motion } from 'motion/react';

import { INDUSTRIES } from '../constants';

import Navbar from './Navbar';
import Hero from './Hero';
import Services from './Services';
import Infrastructure from './Infrastructure';
import HsnCodes from './HsnCodes';
import HowItWorks from './HowItWorks';
import FeedbackSection from './FeedbackSection';
import EnquiryForm from './EnquiryForm';
import Footer from './Footer';
import StickyActions from './StickyActions';
import SectionHeading from './SectionHeading';
import JobsGallerySection from './JobsGallerySection';

import { getServiceIcon } from '@/src/lib/service-icons';
import { getMergedGalleryItems } from '@/src/lib/gallery-display';

interface HomePageProps {
  settings?: any;
  heroImages?: any[];
  services?: any[];
  galleryItems?: any[];
  infrastructureItems?: any[];
  industryItems?: any[];
}

const HomePage = ({ settings, heroImages, services, galleryItems, infrastructureItems, industryItems }: HomePageProps) => {
  const displayGalleryItems = getMergedGalleryItems(galleryItems);
  const displayIndustries = industryItems?.length ? industryItems : INDUSTRIES;

  return (
    <div className="min-h-screen">
      <Navbar settings={settings} />
      <Hero settings={settings} heroImages={heroImages} />



      <Services initialServices={services} settings={settings} />
      <Infrastructure items={infrastructureItems} />

      {/* Industries Served */}
      <section id="industries" className="py-24 px-4 bg-navy text-white overflow-hidden relative">
        <div className="absolute top-0 right-0 w-64 h-64 bg-machine-orange/10 rounded-full -mr-32 -mt-32 blur-3xl" />
        <div className="max-w-7xl mx-auto relative z-10">
          <SectionHeading
            title="Industries We Serve"
            description="Our precision components are trusted by leading companies across various high-growth industrial sectors."
            align="center"
            light
          />
          <div className="flex flex-wrap justify-center gap-4">
            {displayIndustries.map((ind, i) => {
              const Icon = ind.icon || getServiceIcon(ind.iconKey);
              return (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  transition={{ delay: i * 0.05 }}
                  key={i}
                  className="bg-white/10 backdrop-blur-sm border border-white/20 px-6 py-3 rounded-full text-sm font-semibold flex items-center gap-2 group hover:bg-white/20 transition-colors cursor-default"
                >
                  <Icon size={18} className="text-machine-orange group-hover:scale-110 transition-transform" />
                  {ind.name}
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* <HsnCodes /> */}

      <HowItWorks />

      <JobsGallerySection items={displayGalleryItems} settings={settings} />

      <FeedbackSection />

      <EnquiryForm settings={settings} />
      <Footer settings={settings} />
      <StickyActions settings={settings} />
    </div>
  );
};

export default HomePage;
