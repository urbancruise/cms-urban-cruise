"use client";

import type { ReactNode } from "react";
import ImageUpload from "./ImageUpload";
import {
  Field,
  inputCls,
  RichList,
  StringList,
} from "./SectionEditors";
import TipTapRichTextEditor from "./TipTapRichTextEditor";

type Value = Record<string, unknown>;
type Row = Record<string, string>;

const DEFAULT_SALES_PAGE: Value = {
  hero: {
    eyebrow: "Sales Careers in {city}",
    title: "Build your career in",
    titleHighlight: "Sales",
    description:
      "Connect with customers, understand their travel needs and drive business growth.",
    backgroundImageAlt: "Sales careers at Urban Cruise",
    vehiclesImageAlt: "Urban Cruise vehicles",
  },
  openingsSection: {
    eyebrow: "Hiring Now",
    title: "Current Job Openings",
    applyLabel: "Apply Now",
  },
  openings: [
    {
      title: "Sales Executive",
      positions: "5",
      skills: "Communication, Negotiation, Customer Handling, Follow-up",
      description:
        "Connect with customers, understand their travel requirements, share suitable quotations and convert leads into bookings while achieving monthly targets.",
      applicationTitle: "",
      applicationDescription: "",
      applicationMessagePlaceholder: "",
      applicationIcon: "briefcase",
    },
    {
      title: "Pre Sales",
      positions: "3",
      skills: "Lead Handling, Calling, Quotation Support, CRM",
      description:
        "Handle incoming enquiries, understand customer requirements, prepare initial quotations and pass qualified leads to the sales team.",
      applicationTitle: "",
      applicationDescription: "",
      applicationMessagePlaceholder: "",
      applicationIcon: "briefcase",
    },
    {
      title: "Senior Sales Executive",
      positions: "2",
      skills: "Negotiation, Closing Deals, Client Handling, Target Ownership",
      description:
        "Handle larger and corporate opportunities, negotiate pricing, close high-value bookings and guide junior sales executives.",
      applicationTitle: "",
      applicationDescription: "",
      applicationMessagePlaceholder: "",
      applicationIcon: "briefcase",
    },
  ],
  benefits: [
    { icon: "location", title: "Pan India", subtitle: "Travel Network" },
    { icon: "headset", title: "Customer First", subtitle: "Sales Approach" },
    { icon: "chart", title: "High Growth", subtitle: "Career Environment" },
    { icon: "team", title: "Team Driven", subtitle: "Work Culture" },
  ],
  role: {
    eyebrow: "The Sales Role",
    title: "Be the person who makes",
    titleHighlight: "travel happen.",
    paragraphs: [
      "Sales at Urban Cruise is more than simply closing deals. You will speak with customers, understand their travel plans and recommend solutions that fit their requirements.",
      "From family vacations and weddings to corporate travel and pilgrimage journeys, every conversation gives you an opportunity to create value.",
    ],
    bullets: [
      "Understand customer travel requirements",
      "Recommend suitable vehicles and packages",
      "Build strong customer relationships",
      "Follow up with customers and convert opportunities",
    ],
    highlightTitle: "What makes Sales exciting?",
    highlightDescription:
      "Every customer is different. Every trip has a different story. Your job is to understand that story and turn it into the right travel solution.",
    highlights: [
      { icon: "comments", title: "Communication", description: "Talk. Listen. Understand." },
      { icon: "target", title: "Targets", description: "Own your performance." },
      { icon: "heart", title: "Relationships", description: "Build customer trust." },
      { icon: "chart", title: "Growth", description: "Grow with the company." },
    ],
  },
  responsibilities: {
    eyebrow: "What You’ll Do",
    title: "Make Every Customer Conversation Count",
    description:
      "Take ownership of the customer journey from the first conversation to the final booking.",
    items: [
      { icon: "phone", title: "Connect With Customers", description: "Speak with customers through calls, messages and other channels to understand their travel plans." },
      { icon: "search", title: "Understand Requirements", description: "Ask the right questions and identify the vehicle, route and service that best matches the customer." },
      { icon: "document", title: "Create Quotations", description: "Prepare suitable quotations and communicate pricing and service details clearly." },
      { icon: "refresh", title: "Follow Up", description: "Maintain consistent follow-ups and keep every opportunity moving towards conversion." },
      { icon: "trophy", title: "Achieve Targets", description: "Take ownership of sales goals and continuously improve your performance." },
      { icon: "handshake", title: "Build Relationships", description: "Create long-term customer relationships through trust, responsiveness and great service." },
    ],
  },
  qualities: {
    eyebrow: "What We Look For",
    title: "You Don’t Need To Know Everything",
    description:
      "What matters most is your attitude, communication and willingness to learn.",
    items: [
      { title: "Strong Communication", description: "Express yourself clearly and confidently." },
      { title: "Customer Understanding", description: "Listen carefully and identify real needs." },
      { title: "Positive Attitude", description: "Stay energetic even when things get challenging." },
      { title: "Ownership", description: "Take responsibility for your customers and targets." },
      { title: "Negotiation Skills", description: "Find solutions that create value for customers." },
      { title: "Learning Mindset", description: "Keep learning and improving every day." },
    ],
  },
  growth: {
    eyebrow: "Career Growth",
    title: "Grow As You Grow With Us",
    description:
      "Build your sales skills, take greater ownership and progress into leadership opportunities.",
    steps: [
      { title: "Sales Executive", description: "Learn the business, customers and sales process." },
      { title: "Senior Executive", description: "Own larger opportunities and improve conversions." },
      { title: "Team Leader", description: "Guide a team and take ownership of performance." },
      { title: "Sales Leadership", description: "Lead teams, strategy and business growth." },
    ],
  },
  opportunity: {
    eyebrow: "Career opportunities",
    title: "Sales at Urban Cruise {city}",
    description:
      "Connect with customers, understand their travel needs and drive business growth.",
    departmentLabel: "Department",
    locationLabel: "Location",
    buttonLabel: "Explore all departments",
  },
};

const DEFAULT_IT_PAGE: Value = {
  hero: {
    eyebrow: "IT Careers in {city}",
    title: "Build your career in",
    titleHighlight: "IT",
    description:
      "Build technology, products and digital systems that power Urban Cruise. Explore IT career opportunities in {city}.",
    backgroundImageAlt: "IT careers at Urban Cruise",
    vehiclesImageAlt: "Urban Cruise vehicles",
  },
  openingsSection: {
    eyebrow: "Hiring Now",
    title: "Current Job Openings",
    applyLabel: "Apply Now",
  },
  openings: [
    {
      title: "Web App Developer",
      positions: "2",
      skills: "JavaScript, React / Node.js, APIs, Database (MySQL / MongoDB)",
      description:
        "Build and maintain scalable web applications, develop APIs, work with databases and create reliable digital solutions for business operations.",
      applicationTitle: "",
      applicationDescription: "",
      applicationMessagePlaceholder: "",
      applicationIcon: "briefcase",
    },
    {
      title: "Website Developer",
      positions: "2",
      skills: "HTML, CSS, JavaScript, WordPress, Responsive Design",
      description:
        "Design, develop and maintain responsive websites and landing pages, improve page performance and keep the website updated and SEO friendly.",
      applicationTitle: "",
      applicationDescription: "",
      applicationMessagePlaceholder: "",
      applicationIcon: "briefcase",
    },
    {
      title: "Mobile App Developer",
      positions: "1",
      skills: "Flutter / React Native, REST APIs, Firebase, App Store Publishing",
      description:
        "Develop and maintain Android and iOS mobile applications, integrate APIs and deliver smooth, user-friendly app experiences.",
      applicationTitle: "",
      applicationDescription: "",
      applicationMessagePlaceholder: "",
      applicationIcon: "briefcase",
    },
  ],
  benefits: [
    { icon: "code", title: "Modern Tech", subtitle: "Technology Environment" },
    { icon: "bulb", title: "Innovation", subtitle: "Problem Solving Culture" },
    { icon: "chart", title: "High Growth", subtitle: "Career Opportunities" },
    { icon: "team", title: "Team Driven", subtitle: "Collaborative Culture" },
  ],
  role: {
    eyebrow: "The IT Role",
    title: "Build technology that makes",
    titleHighlight: "business happen.",
    paragraphs: [
      "At Urban Cruise, our technology team builds and improves digital systems that support customers, operations and internal teams.",
      "You will work on real-world problems, develop practical solutions and contribute to products that are used every day.",
    ],
    bullets: [
      "Develop and maintain modern web applications",
      "Build scalable and user-friendly digital solutions",
      "Work with APIs, databases and modern technologies",
      "Solve technical problems and improve existing systems",
    ],
    highlightTitle: "What makes IT exciting?",
    highlightDescription:
      "Technology is constantly changing. Every project gives you an opportunity to learn something new, solve challenging problems and build solutions that create real impact.",
    highlights: [
      { icon: "code", title: "Development", description: "Build real products." },
      { icon: "puzzle", title: "Problem Solving", description: "Think. Solve. Improve." },
      { icon: "users", title: "Collaboration", description: "Build with the team." },
      { icon: "chart", title: "Growth", description: "Keep learning every day." },
    ],
  },
  responsibilities: {
    eyebrow: "What You’ll Do",
    title: "Build, Solve & Improve",
    description:
      "Work on meaningful technology projects and contribute to products that improve the way Urban Cruise operates.",
    items: [
      { icon: "code", title: "Develop Applications", description: "Build responsive, reliable and user-friendly web applications using modern development technologies." },
      { icon: "database", title: "Work With Data", description: "Work with databases, APIs and backend systems to build reliable and scalable solutions." },
      { icon: "bug", title: "Debug & Improve", description: "Identify technical issues, debug applications and continuously improve product performance." },
      { icon: "plug", title: "Build Integrations", description: "Connect applications and services through APIs and build smooth digital workflows." },
      { icon: "shield", title: "Maintain Quality", description: "Follow development practices that keep applications secure, maintainable and dependable." },
      { icon: "users", title: "Work As A Team", description: "Collaborate with developers, designers and business teams to turn ideas into working solutions." },
    ],
  },
  qualities: {
    eyebrow: "What We Look For",
    title: "You Don’t Need To Know Everything",
    description:
      "Technology changes quickly. What matters is your curiosity, problem-solving ability and willingness to keep learning.",
    items: [
      { title: "Programming Fundamentals", description: "Understand core programming concepts and logical thinking." },
      { title: "Problem Solving", description: "Break complex problems into practical solutions." },
      { title: "Learning Mindset", description: "Stay curious and continuously learn new technologies." },
      { title: "Teamwork", description: "Communicate clearly and collaborate effectively." },
      { title: "Attention To Detail", description: "Write clean, reliable and maintainable solutions." },
      { title: "Ownership", description: "Take responsibility for your work and keep improving it." },
    ],
  },
  growth: {
    eyebrow: "Career Growth",
    title: "Grow Your Technology Career",
    description:
      "Start with strong fundamentals, take ownership of projects and gradually move into technical and leadership opportunities.",
    steps: [
      { title: "Software Developer", description: "Learn the codebase, tools, products and development process." },
      { title: "Senior Developer", description: "Own larger features, solve complex problems and mentor others." },
      { title: "Technical Lead", description: "Guide technical decisions, projects and development teams." },
      { title: "Technology Leadership", description: "Lead technology strategy, teams and digital transformation." },
    ],
  },
  opportunity: {
    eyebrow: "Career opportunities",
    title: "IT at Urban Cruise {city}",
    description:
      "Build technology, products and digital systems that power Urban Cruise.",
    departmentLabel: "Department",
    locationLabel: "Location",
    buttonLabel: "Explore all departments",
  },
};

const DEFAULT_HUMAN_RESOURCES_PAGE: Value = {
  hero: {
    eyebrow: "Human Resources Careers in {city}",
    title: "Build your career in",
    titleHighlight: "Human Resources",
    description:
      "Build teams, support people and create a workplace where talent can thrive. Explore Human Resources career opportunities at Urban Cruise in {city}.",
    backgroundImageAlt: "Human Resources careers at Urban Cruise",
    vehiclesImageAlt: "Urban Cruise vehicles",
  },
  openingsSection: {
    eyebrow: "Hiring Now",
    title: "Current Job Openings",
    applyLabel: "Apply Now",
  },
  openings: [
    {
      title: "HR Executive",
      positions: "2",
      skills: "Communication, Recruitment, Onboarding, HR Operations",
      description:
        "Support recruitment, coordinate interviews and onboarding, maintain employee records and assist with day-to-day HR operations and employee engagement activities.",
      applicationTitle: "",
      applicationDescription: "Share your details and we'll get in touch with you.",
      applicationMessagePlaceholder: "",
      applicationIcon: "briefcase",
    },
    {
      title: "Senior HR Executive",
      positions: "1",
      skills: "Talent Acquisition, Employee Relations, HR Policies, Team Handling",
      description:
        "Own end-to-end hiring, manage employee relations and HR policies, drive engagement and performance processes and guide junior HR team members.",
      applicationTitle: "",
      applicationDescription: "Share your details and we'll get in touch with you.",
      applicationMessagePlaceholder: "",
      applicationIcon: "briefcase",
    },
  ],
  benefits: [
    { icon: "team", title: "Talent Acquisition", subtitle: "Find and attract the right people for our teams." },
    { icon: "chart", title: "Employee Growth", subtitle: "Support learning, development and career progression." },
    { icon: "heart", title: "Employee Experience", subtitle: "Make every stage of the employee journey meaningful." },
    { icon: "handshake", title: "Healthy Culture", subtitle: "Build a workplace based on trust and collaboration." },
  ],
  role: {
    eyebrow: "The Opportunity",
    title: "Make people your priority.",
    titleHighlight: "",
    paragraphs: [
      "As part of our HR team, you will work closely with employees and business teams to create a smooth, professional and positive workplace experience.",
      "From hiring new talent and onboarding employees to engagement, HR operations and employee support, your work will directly influence how our people experience Urban Cruise.",
      "This role is ideal for someone who enjoys working with people, communicates clearly, stays organised and wants to grow in a dynamic business environment.",
    ],
    bullets: [
      "Work with multiple teams and stakeholders",
      "Participate in recruitment activities",
      "Improve employee experience",
      "Support HR policies and processes",
      "Coordinate onboarding activities",
      "Grow with a fast-moving organisation",
    ],
    highlightTitle: "Human Resources at Urban Cruise",
    highlightDescription:
      "You will play an important role in building teams, supporting employees and strengthening the culture behind our growing organisation.",
  },
  responsibilities: {
    eyebrow: "What You’ll Do",
    title: "Create impact beyond the job title.",
    description:
      "HR at Urban Cruise is about more than paperwork. You'll help people join, grow, perform and feel connected to the organisation.",
    items: [
      { icon: "search", title: "Talent Acquisition", description: "Coordinate recruitment activities, screen candidates and help bring the right talent into the organisation." },
      { icon: "door", title: "Employee Onboarding", description: "Make the joining experience smooth, organised and welcoming for every new employee." },
      { icon: "comments", title: "Employee Engagement", description: "Support initiatives that strengthen communication, collaboration and employee satisfaction." },
      { icon: "document", title: "HR Operations", description: "Maintain HR records, coordinate documentation and support day-to-day HR processes." },
      { icon: "chart", title: "Performance Support", description: "Assist teams with performance processes, feedback cycles and employee development activities." },
      { icon: "users", title: "Culture & Communication", description: "Help create an open, respectful and collaborative workplace culture." },
    ],
  },
  qualities: {
    eyebrow: "What We Look For",
    title: "Bring empathy. Build trust. Stay organised.",
    summaryTitle: "You don't need to know everything on day one.",
    description:
      "We value people who are curious, responsible, approachable and willing to learn while taking ownership of their work.",
    items: [
      { icon: "comments", title: "Strong Communication", description: "" },
      { icon: "users", title: "People Skills", description: "" },
      { icon: "user-check", title: "Hiring Mindset", description: "" },
      { icon: "clipboard", title: "Organisation Skills", description: "" },
      { icon: "lock", title: "Confidentiality", description: "" },
      { icon: "bulb", title: "Problem Solving", description: "" },
    ],
  },
  growth: {
    eyebrow: "Your Growth",
    title: "Grow with the people around you.",
    description:
      "Build your HR career by taking ownership, learning from teams and gradually stepping into larger responsibilities.",
    steps: [
      { title: "HR Executive", description: "Learn HR operations and support everyday people processes." },
      { title: "Senior HR Executive", description: "Own larger HR activities and work closely with teams." },
      { title: "HR Manager", description: "Lead HR initiatives and contribute to business decisions." },
      { title: "People & Culture Lead", description: "Shape culture, people strategy and organisational growth." },
    ],
  },
  opportunity: {
    eyebrow: "Career opportunities",
    title: "Human Resources at Urban Cruise {city}",
    description:
      "Build teams, support people and create a workplace where talent can thrive.",
    departmentLabel: "Department",
    locationLabel: "Location",
    buttonLabel: "Explore all departments",
  },
};

const DEFAULT_DIGITAL_MARKETING_PAGE: Value = {
  hero: {
    eyebrow: "Digital Marketing Careers in {city}",
    title: "Build your career in",
    titleHighlight: "Digital Marketing",
    description:
      "Grow our online presence through content, campaigns, SEO and digital experiences. Explore Digital Marketing career opportunities at Urban Cruise in {city}.",
    backgroundImageAlt: "Digital Marketing careers at Urban Cruise",
    vehiclesImageAlt: "Urban Cruise vehicles",
  },
  openingsSection: {
    eyebrow: "Hiring Now",
    title: "Current Job Openings",
    applyLabel: "Apply Now",
  },
  openings: [
    {
      title: "Social Media Executive",
      positions: "1",
      skills: "Social Media Marketing, Content Planning, Canva, Instagram & Facebook",
      description:
        "Plan and publish engaging content across social platforms, grow audience engagement, run social campaigns and track performance.",
      applicationTitle: "",
      applicationDescription: "Tell us a little about your marketing experience.",
      applicationMessagePlaceholder: "Tell us about your experience...",
      applicationIcon: "marketing",
    },
    {
      title: "Social Media Intern",
      positions: "1",
      skills: "Creativity, Content Ideas, Social Media Platforms, Willingness to Learn",
      description:
        "Assist the social media team with content ideas, post creation, scheduling and engagement while learning how social campaigns work.",
      applicationTitle: "",
      applicationDescription: "Tell us a little about your marketing experience.",
      applicationMessagePlaceholder: "Tell us about your experience...",
      applicationIcon: "marketing",
    },
    {
      title: "SEO Executive",
      positions: "1",
      skills: "On-Page SEO, Keyword Research, Google Analytics, Search Console",
      description:
        "Improve website rankings and organic traffic through keyword research, on-page optimisation, content updates and performance reporting.",
      applicationTitle: "",
      applicationDescription: "Tell us a little about your marketing experience.",
      applicationMessagePlaceholder: "Tell us about your experience...",
      applicationIcon: "marketing",
    },
    {
      title: "SEO Intern",
      positions: "1",
      skills: "SEO Basics, Keyword Research, Content Writing, Eagerness to Learn",
      description:
        "Support the SEO team with keyword research, on-page updates, content optimisation and basic ranking and traffic reports.",
      applicationTitle: "",
      applicationDescription: "Tell us a little about your marketing experience.",
      applicationMessagePlaceholder: "Tell us about your experience...",
      applicationIcon: "marketing",
    },
    {
      title: "Graphic Executive",
      positions: "1",
      skills: "Photoshop, Illustrator, Canva, Creative Design",
      description:
        "Design social media creatives, banners, ads and marketing material that stay consistent with the Urban Cruise brand.",
      applicationTitle: "",
      applicationDescription: "Tell us a little about your marketing experience.",
      applicationMessagePlaceholder: "Tell us about your experience...",
      applicationIcon: "marketing",
    },
    {
      title: "Graphic Intern",
      positions: "1",
      skills: "Canva, Photoshop Basics, Creativity, Willingness to Learn",
      description:
        "Assist the design team in creating social media posts, banners and promotional creatives while building hands-on design experience.",
      applicationTitle: "",
      applicationDescription: "Tell us a little about your marketing experience.",
      applicationMessagePlaceholder: "Tell us about your experience...",
      applicationIcon: "marketing",
    },
  ],
  benefits: [
    { icon: "search", title: "SEO", subtitle: "Help customers find us." },
    { icon: "bullhorn", title: "Campaigns", subtitle: "Reach the right audience." },
    { icon: "share", title: "Social Media", subtitle: "Build our digital presence." },
    { icon: "chart", title: "Analytics", subtitle: "Measure what works." },
  ],
  role: {
    eyebrow: "The Digital Marketing Role",
    title: "Turn ideas into",
    titleHighlight: "digital growth.",
    paragraphs: [
      "At Urban Cruise, Digital Marketing is about more than posting content. You will help people discover our travel services, understand our brand and take the next step towards booking.",
      "You will work across different digital channels and learn how creative ideas, data and customer behaviour come together to create measurable business results.",
    ],
    bullets: [
      "Plan and execute digital marketing campaigns",
      "Improve website visibility through SEO",
      "Create engaging social media and marketing content",
      "Track campaigns, traffic, leads and performance",
    ],
    highlightTitle: "What makes Digital Marketing exciting?",
    highlightDescription:
      "Every campaign gives you a chance to experiment, learn and improve. You will see how content, search, social media and performance marketing can turn attention into real customers.",
    highlights: [
      { icon: "search", title: "SEO", description: "Help customers find us." },
      { icon: "bullhorn", title: "Campaigns", description: "Reach the right audience." },
      { icon: "share", title: "Social Media", description: "Build our digital presence." },
      { icon: "chart", title: "Analytics", description: "Measure what works." },
    ],
  },
  responsibilities: {
    eyebrow: "What You’ll Do",
    title: "Build Our Digital Presence",
    description:
      "Work across multiple digital channels and help Urban Cruise connect with more travellers.",
    items: [
      { icon: "search", title: "SEO & Website Growth", description: "Improve website visibility, keyword rankings, content quality and organic traffic across Urban Cruise travel pages." },
      { icon: "bullhorn", title: "Digital Campaigns", description: "Support and manage campaigns across platforms to reach relevant audiences and generate quality enquiries." },
      { icon: "users", title: "Social Media", description: "Help plan, create and publish engaging content across social platforms while growing audience engagement." },
      { icon: "pen", title: "Content Marketing", description: "Create useful and engaging content for travel audiences, campaigns, landing pages and social media." },
      { icon: "chart", title: "Analytics & Reporting", description: "Monitor traffic, campaign performance, leads and other important metrics to understand what is working." },
      { icon: "bulb", title: "Ideas & Experiments", description: "Bring new ideas, test different approaches and continuously look for better ways to grow the Urban Cruise brand." },
    ],
  },
  qualities: {
    eyebrow: "What We Look For",
    title: "Curiosity Matters More Than Perfection",
    description:
      "You do not need to know every marketing tool from day one. We value curiosity, creativity and the willingness to learn.",
    items: [
      { title: "SEO Understanding", description: "Interest in search engines, keywords and website growth." },
      { title: "Content & Creativity", description: "Write and think of content that people want to engage with." },
      { title: "Social Media", description: "Understand trends, platforms and audience behaviour." },
      { title: "Analytical Thinking", description: "Use numbers and data to understand campaign performance." },
      { title: "Performance Mindset", description: "Focus on traffic, leads, conversions and measurable results." },
      { title: "Learning Mindset", description: "Stay updated with changing digital trends and platforms." },
    ],
  },
  growth: {
    eyebrow: "Career Growth",
    title: "Build Your Digital Marketing Career",
    description:
      "Develop expertise across channels, take ownership of campaigns and grow towards digital marketing leadership.",
    steps: [
      { title: "Digital Marketing Executive", description: "Learn digital channels, campaigns, content and analytics." },
      { title: "Senior Executive", description: "Own campaigns, channels and measurable marketing outcomes." },
      { title: "Digital Marketing Lead", description: "Lead campaigns, strategy and marketing initiatives." },
      { title: "Marketing Manager", description: "Drive digital strategy, teams and overall brand growth." },
    ],
  },
  opportunity: {
    eyebrow: "Career opportunities",
    title: "Digital Marketing at Urban Cruise {city}",
    description:
      "Grow our online presence through content, campaigns, SEO and digital experiences.",
    departmentLabel: "Department",
    locationLabel: "Location",
    buttonLabel: "Explore all departments",
  },
};

const DEFAULT_OPERATIONS_PAGE: Value = {
  hero: {
    eyebrow: "Operations Careers in {city}",
    title: "Build your career in",
    titleHighlight: "Operations",
    description:
      "Make every journey smooth by coordinating vehicles, partners and travel operations. Explore Operations career opportunities at Urban Cruise in {city}.",
    backgroundImageAlt: "Operations careers at Urban Cruise",
    vehiclesImageAlt: "Urban Cruise vehicles",
  },
  openingsSection: {
    eyebrow: "Hiring Now",
    title: "Current Job Openings",
    applyLabel: "Apply Now",
  },
  openings: [
    {
      title: "Operations Executive",
      positions: "1",
      skills: "Operations Coordination, Vendor Management, Customer Support, Problem Solving",
      description:
        "Coordinate vehicle and travel operations, support customers and drivers, resolve day-to-day service issues and help ensure every journey runs smoothly.",
      applicationTitle: "Operations",
      applicationDescription: "Share your details and we'll get in touch.",
      applicationMessagePlaceholder:
        "Tell us about your operations experience...",
      applicationIcon: "operations",
    },
  ],
  benefits: [
    { icon: "calendar", title: "Trip Coordination", subtitle: "Keep every journey organised." },
    { icon: "bus", title: "Vehicle Management", subtitle: "Coordinate drivers and vehicles." },
    { icon: "team", title: "Teamwork", subtitle: "Work across multiple teams." },
    { icon: "chart", title: "Growth", subtitle: "Build practical operations skills." },
  ],
  role: {
    eyebrow: "The Operations Role",
    title: "Turn every plan into a",
    titleHighlight: "smooth journey.",
    paragraphs: [
      "At Urban Cruise, Operations is where planning meets execution. You will help coordinate trips, manage schedules, work with vendors and drivers, and ensure every journey is delivered smoothly.",
      "You will work closely with internal teams, customers and operational partners to solve problems quickly and keep every trip on track.",
    ],
    bullets: [
      "Coordinate daily trips and travel operations.",
      "Manage vehicle, driver and vendor coordination.",
      "Monitor trip schedules and operational requirements.",
      "Handle customer and team coordination.",
      "Resolve operational issues quickly and effectively.",
    ],
    highlightTitle: "What makes Operations exciting?",
    highlightDescription:
      "Every day brings a new challenge. You will coordinate people, vehicles and schedules while learning how a travel business operates behind the scenes.",
    highlights: [
      { icon: "calendar", title: "Trip Coordination", description: "Keep every journey organised." },
      { icon: "bus", title: "Vehicle Management", description: "Coordinate drivers and vehicles." },
      { icon: "users", title: "Teamwork", description: "Work across multiple teams." },
      { icon: "chart", title: "Growth", description: "Build practical operations skills." },
    ],
  },
  responsibilities: {
    eyebrow: "What You Will Do",
    title: "Make every detail work together.",
    description:
      "Help turn bookings and plans into reliable travel experiences through consistent coordination and follow-through.",
    items: [
      { icon: "route", title: "Trip Planning", description: "Review trip requirements, schedules and coordination details to keep journeys on track." },
      { icon: "bus", title: "Vehicle Coordination", description: "Coordinate vehicle availability, driver details and timely trip execution." },
      { icon: "headset", title: "Customer Support", description: "Help address customer questions and communicate operational updates clearly." },
      { icon: "users", title: "Team Coordination", description: "Collaborate with sales, vendors, drivers and internal stakeholders." },
      { icon: "check", title: "Quality Checks", description: "Verify trip information and help maintain operational standards." },
      { icon: "bulb", title: "Problem Solving", description: "Respond to unexpected changes calmly and identify practical solutions." },
    ],
  },
  qualities: {
    eyebrow: "What We Value",
    title: "Skills that help you succeed.",
    description:
      "We value organised, dependable people who communicate clearly and are ready to learn.",
    items: [
      { title: "Communication", description: "Clear and professional coordination with customers and teams." },
      { title: "Organisation", description: "Ability to manage schedules, information and priorities." },
      { title: "Problem Solving", description: "A practical approach to changing plans and daily challenges." },
      { title: "Attention to Detail", description: "Careful checking of bookings, timings and trip requirements." },
      { title: "Team Collaboration", description: "Willingness to work with different teams and partners." },
      { title: "Learning Mindset", description: "Openness to feedback, tools and improved processes." },
    ],
  },
  growth: {
    eyebrow: "Your Career Journey",
    title: "Grow with every experience.",
    description:
      "Build operational knowledge, take ownership and develop into roles with greater responsibility.",
    steps: [
      { title: "Operations Executive", description: "Learn trip coordination and daily processes." },
      { title: "Senior Executive", description: "Handle complex trips and take more ownership." },
      { title: "Team Leader", description: "Support team performance and process quality." },
      { title: "Operations Manager", description: "Lead planning, coordination and improvements." },
    ],
  },
  opportunity: {
    eyebrow: "Career opportunities",
    title: "Operations at Urban Cruise {city}",
    description:
      "Make every journey smooth by coordinating vehicles, partners and travel operations.",
    departmentLabel: "Department",
    locationLabel: "Location",
    buttonLabel: "Explore all departments",
  },
};

const DEFAULT_ACCOUNTS_FINANCE_PAGE: Value = {
  hero: {
    eyebrow: "Finance & Accountant Careers in {city}",
    title: "Build your career in",
    titleHighlight: "Finance & Accountant",
    description:
      "Manage financial operations, reporting, accounting and business controls. Explore Finance & Accountant career opportunities at Urban Cruise in {city}.",
    backgroundImageAlt: "Finance & Accountant careers at Urban Cruise",
    vehiclesImageAlt: "Urban Cruise vehicles",
  },
  openingsSection: {
    eyebrow: "Hiring Now",
    title: "Current Job Openings",
    applyLabel: "Apply Now",
  },
  openings: [
    {
      title: "Senior Accounts Executive",
      positions: "2",
      skills: "Accounting, Tally, Excel, Billing & Reconciliation",
      description:
        "Manage day-to-day accounting and bookkeeping, handle billing and payments, support reconciliation and financial reporting, and guide junior accounts team members.",
      applicationTitle: "Finance & Accountant",
      applicationDescription: "Share your details and we'll get in touch.",
      applicationMessagePlaceholder:
        "Tell us about your accounting experience...",
      applicationIcon: "finance",
    },
  ],
  benefits: [
    { icon: "document", title: "Financial Records", subtitle: "Keep transactions and records accurate and organised." },
    { icon: "clipboard", title: "Billing & Payments", subtitle: "Support smooth billing, invoices and payment tracking." },
    { icon: "chart", title: "Financial Reporting", subtitle: "Help prepare clear reports for business decisions." },
    { icon: "shield", title: "Accuracy & Compliance", subtitle: "Follow processes and handle financial information responsibly." },
  ],
  role: {
    eyebrow: "The Opportunity",
    title: "Make every number count.",
    titleHighlight: "",
    paragraphs: [
      "The Finance & Accounting team helps maintain the financial foundation of Urban Cruise. From recording transactions and managing invoices to tracking payments and preparing reports, every detail matters.",
      "You will work with internal teams to organise financial information, support routine accounting activities and help ensure that records are maintained clearly and accurately.",
      "This opportunity is suited to someone who is organised, detail-oriented, comfortable working with numbers and eager to learn in a growing business.",
    ],
    bullets: [
      "Maintain accurate financial records",
      "Assist with invoices and billing",
      "Track payments and expenses",
      "Support financial reporting",
      "Coordinate with internal teams",
      "Handle financial data responsibly",
    ],
    highlightTitle: "Finance & Accounting at Urban Cruise",
    highlightDescription:
      "Support the financial processes that help our teams work efficiently and our business move forward with confidence.",
  },
  responsibilities: {
    eyebrow: "What You'll Do",
    title: "Bring clarity to every transaction.",
    description:
      "Contribute to reliable financial operations through careful record-keeping, organised processes and timely coordination.",
    items: [
      { icon: "document", title: "Accounting & Bookkeeping", description: "Assist in recording daily transactions and keeping accounting records organised and up to date." },
      { icon: "clipboard", title: "Billing & Invoicing", description: "Support invoice preparation, billing records and coordination related to outstanding payments." },
      { icon: "calculator", title: "Payments & Expenses", description: "Help track incoming payments, business expenses and supporting financial documentation." },
      { icon: "chart", title: "Financial Reporting", description: "Organise financial data and assist with routine summaries and reports for the team." },
      { icon: "check", title: "Reconciliation Support", description: "Assist with checking financial entries, matching records and identifying discrepancies for review." },
      { icon: "clipboard", title: "Documentation & Coordination", description: "Maintain organised financial documents and coordinate with relevant teams when information is needed." },
    ],
  },
  qualities: {
    eyebrow: "What We Look For",
    title: "Think clearly. Work accurately.",
    summaryTitle: "Careful work makes a real difference.",
    description:
      "We value people who take ownership, pay attention to details, respect confidentiality and are willing to learn and improve their skills.",
    items: [
      { icon: "calculator", title: "Comfort with Numbers", description: "" },
      { icon: "search", title: "Attention to Detail", description: "" },
      { icon: "document", title: "Excel & Data Handling", description: "" },
      { icon: "clipboard", title: "Organisation Skills", description: "" },
      { icon: "lock", title: "Confidentiality", description: "" },
      { icon: "comments", title: "Team Communication", description: "" },
    ],
  },
  growth: {
    eyebrow: "Your Growth",
    title: "Build your career with confidence.",
    description:
      "Develop your accounting knowledge, take ownership of your work and grow towards greater responsibility as your skills and experience progress.",
    steps: [
      { title: "Accounts Executive", description: "Build your foundation in daily accounting and financial records." },
      { title: "Senior Accounts Executive", description: "Manage broader accounting activities and reporting tasks." },
      { title: "Accounts Manager", description: "Coordinate financial operations and support stronger processes." },
      { title: "Finance Lead", description: "Contribute to financial planning, controls and business decisions." },
    ],
  },
  opportunity: {
    eyebrow: "Career opportunities",
    title: "Accounts & Finance at Urban Cruise {city}",
    description:
      "Manage financial operations, reporting, accounting and business controls.",
    departmentLabel: "Department",
    locationLabel: "Location",
    buttonLabel: "Explore all departments",
  },
};

const ICON_OPTIONS = [
  ["comments", "Conversation"],
  ["target", "Target"],
  ["heart", "Heart"],
  ["chart", "Growth chart"],
  ["phone", "Phone"],
  ["search", "Search"],
  ["document", "Document"],
  ["refresh", "Follow-up"],
  ["trophy", "Achievement"],
  ["handshake", "Handshake"],
  ["puzzle", "Problem solving"],
  ["database", "Database"],
  ["bug", "Bug fixing"],
  ["plug", "Integration"],
  ["shield", "Quality and security"],
  ["users", "Collaboration"],
  ["door", "Onboarding"],
  ["user-check", "Hiring mindset"],
  ["clipboard", "Organisation"],
  ["lock", "Confidentiality"],
  ["bulb", "Problem solving"],
  ["bullhorn", "Campaigns"],
  ["share", "Social media"],
  ["pen", "Content writing"],
  ["calendar", "Trip coordination"],
  ["bus", "Vehicle"],
  ["headset", "Customer support"],
  ["route", "Trip planning"],
  ["check", "Quality checks"],
  ["calculator", "Calculator"],
] as const;

const BENEFIT_ICON_OPTIONS = [
  ["location", "Travel network"],
  ["headset", "Customer support"],
  ["chart", "Growth"],
  ["team", "Team"],
  ["code", "Technology"],
  ["bulb", "Innovation"],
  ["heart", "Employee experience"],
  ["handshake", "Healthy culture"],
  ["search", "SEO"],
  ["bullhorn", "Campaigns"],
  ["share", "Social media"],
  ["calendar", "Trip coordination"],
  ["bus", "Vehicle management"],
  ["document", "Financial records"],
  ["clipboard", "Billing & documents"],
  ["shield", "Accuracy & compliance"],
] as const;

function isRecord(item: unknown): item is Value {
  return item !== null && typeof item === "object" && !Array.isArray(item);
}

function rowsFrom(value: unknown, fallback: Row[]): Row[] {
  if (!Array.isArray(value)) return fallback;
  return value.filter(isRecord).map((item) =>
    Object.fromEntries(
      Object.keys(fallback[0] || {}).map((key) => [
        key,
        typeof item[key] === "string" || typeof item[key] === "number"
          ? String(item[key])
          : "",
      ])
    )
  );
}

export default function CareerRoleSectionEditor({
  value,
  onChange,
  rolePage = "sales",
}: {
  value: Value;
  onChange: (value: Value) => void;
  rolePage?:
    | "sales"
    | "it"
    | "human-resources"
    | "digital-marketing"
    | "operations"
    | "accounts-finance";
}) {
  const defaults =
    rolePage === "it"
      ? DEFAULT_IT_PAGE
      : rolePage === "human-resources"
        ? DEFAULT_HUMAN_RESOURCES_PAGE
        : rolePage === "digital-marketing"
          ? DEFAULT_DIGITAL_MARKETING_PAGE
          : rolePage === "operations"
            ? DEFAULT_OPERATIONS_PAGE
            : rolePage === "accounts-finance"
              ? DEFAULT_ACCOUNTS_FINANCE_PAGE
              : DEFAULT_SALES_PAGE;
  const departmentLabel =
    rolePage === "it"
      ? "IT"
      : rolePage === "human-resources"
        ? "Human Resources"
        : rolePage === "digital-marketing"
          ? "Digital Marketing"
          : rolePage === "operations"
            ? "Operations"
            : rolePage === "accounts-finance"
              ? "Accounts & Finance"
              : "Sales";
  const isHumanResources = rolePage === "human-resources";
  const isCalloutRole =
    isHumanResources || rolePage === "accounts-finance";
  const nested = (key: string) => {
    const saved = isRecord(value[key]) ? value[key] : {};
    return { ...(defaults[key] as Value), ...saved };
  };
  const setSection = (section: string, key: string, next: unknown) =>
    onChange({
      ...value,
      [section]: { ...nested(section), [key]: next },
    });
  const field = (section: string, key: string, label: string) => {
    const sectionValue = nested(section);
    const current =
      typeof sectionValue[key] === "string" ? sectionValue[key] : "";
    return (
      <Field label={label}>
        <input
          value={current}
          onChange={(event) => setSection(section, key, event.target.value)}
          className={inputCls}
          placeholder={String((defaults[section] as Value)[key] || "")}
        />
      </Field>
    );
  };
  const textarea = (
    section: string,
    key: string,
    label: string,
    rows = 3
  ) => {
    const sectionValue = nested(section);
    const current =
      typeof sectionValue[key] === "string" ? sectionValue[key] : "";
    return (
      <Field label={label}>
        <TipTapRichTextEditor
          value={current}
          onChange={(nextValue) => setSection(section, key, nextValue)}
          minHeight={rows * 24}
        />
      </Field>
    );
  };
  const stringList = (section: string, key: string, label: string) => {
    const sectionValue = nested(section);
    const fallback = (defaults[section] as Value)[key];
    const saved = sectionValue[key];
    return (
      <Field label={label}>
        <StringList
          items={
            Array.isArray(saved)
              ? saved.filter((item): item is string => typeof item === "string")
              : Array.isArray(fallback)
                ? (fallback as string[])
                : []
          }
          onChange={(items) => setSection(section, key, items)}
          placeholder={label}
        />
      </Field>
    );
  };
  const paragraphList = (section: string, key: string, label: string) => {
    const saved = nested(section)[key];
    const fallback = (defaults[section] as Value)[key];
    const paragraphs = Array.isArray(saved)
      ? saved.filter((item): item is string => typeof item === "string")
      : Array.isArray(fallback)
        ? (fallback as string[])
        : [];
    return (
      <Field label={label}>
        <TipTapRichTextEditor
          value={paragraphs.join("\n")}
          onChange={(content) =>
            setSection(section, key, content.trim() ? [content] : [])
          }
          minHeight={160}
        />
      </Field>
    );
  };
  const list = (key: string) => {
    const saved = value[key];
    const fallback = defaults[key] as Row[];
    return rowsFrom(saved, fallback);
  };
  const nestedRows = (section: string, key: string) => {
    const saved = nested(section)[key];
    const fallback = (defaults[section] as Value)[key];
    return rowsFrom(saved, Array.isArray(fallback) ? (fallback as Row[]) : []);
  };

  const updateTopRows = (key: string, items: Row[]) =>
    onChange({ ...value, [key]: items });

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-teal-200 bg-gradient-to-r from-teal-50 via-white to-white p-5">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-700">
          {departmentLabel} role page
        </p>
        <h2 className="mt-1 text-lg font-bold text-slate-900">
          Edit page content from top to bottom
        </h2>
        <p className="mt-1 text-sm leading-6 text-slate-600">
          Each numbered block below matches a section on the {departmentLabel}{" "}
          careers page.
        </p>
      </div>

      <RoleEditorPanel
        number="01"
        title="Hero banner"
        description="The first banner visitors see, including its heading, images and introduction."
      >
        {field("hero", "eyebrow", "Eyebrow (use {city} for the current city)")}
        <div className="grid gap-4 sm:grid-cols-2">
          {field("hero", "title", "Title")}
          {field("hero", "titleHighlight", "Title highlight")}
        </div>
        {textarea("hero", "description", "Description")}
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-3">
            <ImageUpload
              label="Background image"
              scope="hero"
              value={String(nested("hero").backgroundImage || "") || null}
              publicId={String(nested("hero").backgroundImagePublicId || "") || null}
              onChange={(url, publicId) =>
                onChange({
                  ...value,
                  hero: {
                    ...nested("hero"),
                    backgroundImage: url || "",
                    backgroundImagePublicId: publicId || "",
                  },
                })
              }
            />
            {field("hero", "backgroundImageAlt", "Background image alt text")}
          </div>
          <div className="space-y-3">
            <ImageUpload
              label="Vehicle image"
              scope="hero"
              value={String(nested("hero").vehiclesImage || "") || null}
              publicId={String(nested("hero").vehiclesImagePublicId || "") || null}
              onChange={(url, publicId) =>
                onChange({
                  ...value,
                  hero: {
                    ...nested("hero"),
                    vehiclesImage: url || "",
                    vehiclesImagePublicId: publicId || "",
                  },
                })
              }
            />
            {field("hero", "vehiclesImageAlt", "Vehicle image alt text")}
          </div>
        </div>
      </RoleEditorPanel>

      <RoleEditorPanel
        number="02"
        title="Current job openings"
        description="The open positions, job details and application form text shown to candidates."
      >
        <div className="grid gap-4 sm:grid-cols-3">
          {field("openingsSection", "eyebrow", "Eyebrow")}
          {field("openingsSection", "title", "Heading")}
          {field("openingsSection", "applyLabel", "Apply button label")}
        </div>
        <RichList<Row>
          label={`${departmentLabel} job openings`}
          items={list("openings")}
          onChange={(items) => updateTopRows("openings", items)}
          emptyItem={{
            title: "",
            positions: "1",
            skills: "",
            description: "",
            applicationTitle: "",
            applicationDescription: "",
            applicationMessagePlaceholder: "",
            applicationIcon: "briefcase",
          }}
          renderItem={(item, update) => (
            <div className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
              <Field label="Job title">
                <input value={item.title || ""} onChange={(event) => update({ ...item, title: event.target.value })} className={inputCls} placeholder="Sales Executive" />
              </Field>
              <Field label="Number of positions">
                <input type="number" min="1" value={item.positions || ""} onChange={(event) => update({ ...item, positions: event.target.value })} className={inputCls} />
              </Field>
              <Field label="Skills (comma-separated)">
                <input value={item.skills || ""} onChange={(event) => update({ ...item, skills: event.target.value })} className={inputCls} placeholder="Communication, Negotiation" />
              </Field>
              <Field label="Application form icon">
                <select value={item.applicationIcon || "briefcase"} onChange={(event) => update({ ...item, applicationIcon: event.target.value })} className={inputCls}>
                  <option value="briefcase">Briefcase</option>
                  <option value="marketing">Marketing</option>
                  <option value="operations">Operations</option>
                  <option value="finance">Finance</option>
                </select>
              </Field>
              {["description", "applicationTitle", "applicationDescription", "applicationMessagePlaceholder"].map((key) => (
                <Field key={key} label={key === "description" ? "Job description" : key.replace("application", "Application ").replace(/([A-Z])/g, " $1").trim()}>
                  {key === "description" || key === "applicationDescription" ? (
                    <TipTapRichTextEditor
                      value={item[key] || ""}
                      onChange={(nextValue) => update({ ...item, [key]: nextValue })}
                      minHeight={72}
                    />
                  ) : (
                    <textarea
                      value={item[key] || ""}
                      onChange={(event) => update({ ...item, [key]: event.target.value })}
                      className={`${inputCls} min-h-[5rem] resize-y`}
                      rows={3}
                    />
                  )}
                </Field>
              ))}
            </div>
          )}
        />
      </RoleEditorPanel>

      <RoleEditorPanel
        number="03"
        title="Benefits strip"
        description="The short benefit cards displayed directly below the hero banner."
      >
        <RichList<Row>
          label="Benefit cards"
          items={list("benefits")}
          onChange={(items) => updateTopRows("benefits", items)}
          emptyItem={{
            icon:
              rolePage === "it"
                ? "code"
                : rolePage === "human-resources"
                  ? "team"
                  : rolePage === "digital-marketing"
                    ? "search"
                    : rolePage === "operations"
                      ? "calendar"
                      : rolePage === "accounts-finance"
                        ? "document"
                        : "location",
            title: "",
            subtitle: "",
          }}
          renderItem={(item, update) => (
            <div className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3">
              <Field label="Icon">
                <select value={item.icon || "location"} onChange={(event) => update({ ...item, icon: event.target.value })} className={inputCls}>
                  {BENEFIT_ICON_OPTIONS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                </select>
              </Field>
              <Field label="Title">
                <input value={item.title || ""} onChange={(event) => update({ ...item, title: event.target.value })} className={inputCls} />
              </Field>
              <Field label="Subtitle">
                <input value={item.subtitle || ""} onChange={(event) => update({ ...item, subtitle: event.target.value })} className={inputCls} />
              </Field>
            </div>
          )}
        />
      </RoleEditorPanel>

      <RoleEditorPanel
        number="04"
        title="Role overview"
        description="The role introduction, key points and callout or highlight content."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {field("role", "eyebrow", "Eyebrow")}
          {field("role", "title", "Title")}
          {!isCalloutRole && field("role", "titleHighlight", "Title highlight")}
          {field(
            "role",
            "highlightTitle",
            isCalloutRole ? "Callout heading" : "Highlight card heading"
          )}
        </div>
        {paragraphList("role", "paragraphs", "Overview paragraphs")}
        {stringList("role", "bullets", "Overview bullet points")}
        {textarea(
          "role",
          "highlightDescription",
          isCalloutRole ? "Callout description" : "Highlight card description"
        )}
        {!isCalloutRole && (
          <RichList<Row>
            label={`${departmentLabel} highlight cards`}
            items={nestedRows("role", "highlights")}
            onChange={(items) => setSection("role", "highlights", items)}
            emptyItem={{
              icon:
                rolePage === "it"
                  ? "code"
                  : rolePage === "digital-marketing"
                    ? "search"
                    : rolePage === "operations"
                      ? "calendar"
                      : "comments",
              title: "",
              description: "",
            }}
            renderItem={(item, update) => (
              <div className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3">
                <IconSelect value={item.icon} onChange={(icon) => update({ ...item, icon })} />
                <TextInput label="Card title" value={item.title} onChange={(title) => update({ ...item, title })} />
                <TextInput label="Card description" value={item.description} onChange={(description) => update({ ...item, description })} />
              </div>
            )}
          />
        )}
      </RoleEditorPanel>

      <RoleEditorPanel
        number="05"
        title="Responsibilities"
        description="The main tasks and day-to-day work cards for this role."
      >
        <CardListEditor
          title="Responsibilities"
          value={nested("responsibilities")}
          defaults={defaults.responsibilities as Value}
          onChange={(key, next) => setSection("responsibilities", key, next)}
          emptyIcon={
            rolePage === "it"
              ? "code"
              : rolePage === "digital-marketing"
                ? "search"
                : rolePage === "operations"
                  ? "route"
                  : rolePage === "accounts-finance"
                    ? "calculator"
                    : "phone"
          }
        />
      </RoleEditorPanel>

      <RoleEditorPanel
        number="06"
        title="Qualities we look for"
        description="The skills, qualities and candidate profile shown on the page."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {field("qualities", "eyebrow", "Eyebrow")}
          {field("qualities", "title", "Heading")}
        </div>
        {isCalloutRole && field("qualities", "summaryTitle", "Summary heading")}
        {textarea("qualities", "description", "Description")}
        <RichList<Row>
          label="Qualities cards"
          items={nestedRows("qualities", "items")}
          onChange={(items) => setSection("qualities", "items", items)}
          emptyItem={
            isCalloutRole
              ? {
                  icon: rolePage === "accounts-finance" ? "calculator" : "comments",
                  title: "",
                  description: "",
                }
              : { title: "", description: "" }
          }
          renderItem={(item, update) => (
            <div className={`grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 ${isCalloutRole ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
              {isCalloutRole && (
                <IconSelect
                  value={item.icon}
                  onChange={(icon) => update({ ...item, icon })}
                />
              )}
              <TextInput label="Card title" value={item.title} onChange={(title) => update({ ...item, title })} />
              {!isCalloutRole && (
                <TextInput label="Card description" value={item.description} onChange={(description) => update({ ...item, description })} />
              )}
            </div>
          )}
        />
      </RoleEditorPanel>

      <RoleEditorPanel
        number="07"
        title="Career growth"
        description="The career progression steps that show how someone can grow in this role."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {field("growth", "eyebrow", "Eyebrow")}
          {field("growth", "title", "Heading")}
        </div>
        {textarea("growth", "description", "Description")}
        <RichList<Row>
          label="Career growth steps"
          items={nestedRows("growth", "steps")}
          onChange={(items) => setSection("growth", "steps", items)}
          emptyItem={{ title: "", description: "" }}
          renderItem={(item, update) => (
            <div className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
              <TextInput label="Step title" value={item.title} onChange={(title) => update({ ...item, title })} />
              <TextInput label="Step description" value={item.description} onChange={(description) => update({ ...item, description })} />
            </div>
          )}
        />
      </RoleEditorPanel>

      <RoleEditorPanel
        number="08"
        title="Career opportunity call-to-action"
        description="The closing section of the page, including its message and button label."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {field("opportunity", "eyebrow", "Eyebrow")}
          {field("opportunity", "title", "Heading (use {city} for the current city)")}
          {field("opportunity", "departmentLabel", "Department label")}
          {field("opportunity", "locationLabel", "Location label")}
          {field("opportunity", "buttonLabel", "Button label")}
        </div>
        {textarea("opportunity", "description", "Description")}
      </RoleEditorPanel>
    </div>
  );
}

function RoleEditorPanel({
  number,
  title,
  description,
  children,
}: {
  number: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-start gap-4 border-b border-teal-100 bg-gradient-to-r from-teal-50 to-white p-4 sm:p-5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-700 text-sm font-bold text-white">
          {number}
        </span>
        <div>
          <h3 className="text-base font-bold text-slate-900 sm:text-lg">
            {title}
          </h3>
          <p className="mt-1 text-sm leading-6 text-slate-600">{description}</p>
        </div>
      </div>
      <div className="space-y-4 p-4 sm:p-5">{children}</div>
    </section>
  );
}

function TextInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value?: string;
  onChange: (value: string) => void;
}) {
  return (
    <Field label={label}>
      <input value={value || ""} onChange={(event) => onChange(event.target.value)} className={inputCls} />
    </Field>
  );
}

function IconSelect({
  value,
  onChange,
}: {
  value?: string;
  onChange: (value: string) => void;
}) {
  return (
    <Field label="Icon">
      <select value={value || "comments"} onChange={(event) => onChange(event.target.value)} className={inputCls}>
        {ICON_OPTIONS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </select>
    </Field>
  );
}

function CardListEditor({
  title,
  value,
  defaults,
  onChange,
  emptyIcon,
}: {
  title: string;
  value: Value;
  defaults: Value;
  onChange: (key: string, value: unknown) => void;
  emptyIcon: string;
}) {
  const items = rowsFrom(value.items, defaults.items as Row[]);
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {["eyebrow", "title"].map((key) => (
          <TextInput
            key={key}
            label={key === "title" ? "Heading" : "Eyebrow"}
            value={typeof value[key] === "string" ? value[key] : String(defaults[key] || "")}
            onChange={(next) => onChange(key, next)}
          />
        ))}
      </div>
      <TextInput
        label="Description"
        value={typeof value.description === "string" ? value.description : String(defaults.description || "")}
        onChange={(next) => onChange("description", next)}
      />
      <RichList<Row>
        label={`${title} cards`}
        items={items}
        onChange={(next) => onChange("items", next)}
        emptyItem={{ icon: emptyIcon, title: "", description: "" }}
        renderItem={(item, update) => (
          <div className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3">
            <IconSelect value={item.icon} onChange={(icon) => update({ ...item, icon })} />
            <TextInput label="Card title" value={item.title} onChange={(next) => update({ ...item, title: next })} />
            <TextInput label="Card description" value={item.description} onChange={(next) => update({ ...item, description: next })} />
          </div>
        )}
      />
    </div>
  );
}
