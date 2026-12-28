import { useQuery } from "@tanstack/react-query";
import { motion } from "motion/react";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link, useNavigate } from "react-router-dom";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import { supabase } from "@/integrations/supabase/client";
import { useStoryProsCampaign } from "@/hooks/useStoryProsCampaign";

const BRAND_COLORS = {
  primary: "#8861d4",
  secondary: "#f3ebf8",
  deepPurple: "#3b1f59",
  white: "#ffffff",
  border: "#dedede",
  text: "#121212",
};

const EarlySupportersWall = () => {
  const navigate = useNavigate();
  const campaignStatus = useStoryProsCampaign();
  // Member records are private: visitors only ever receive shortened names.
  const { data: supporterNames = [], isPending, isError, refetch } = useQuery({
    queryKey: ["early-supporters-names"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_early_supporters_names");
      if (error) throw error;
      return data ?? [];
    },
  });
  const supporterCount = supporterNames.length;

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: BRAND_COLORS.white }}>
      <SEOHead
        title="Story Pros Early Supporters | Empowered DLD"
        description="Meet the families who are helping build something special for children who deserve to be heard."
        path="/storypros/supporters"
        ogImage="https://images.unsplash.com/photo-1552664730-d307ca884978?w=1200&h=630&fit=crop"
      />

      <Header />

      <main className="flex-grow">
        {/* Hero Section */}
        <section
          className="py-20 px-4 sm:px-6 lg:px-8"
          style={{ backgroundColor: BRAND_COLORS.secondary }}
        >
          <div className="max-w-4xl mx-auto text-center">
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <h1
                className="text-4xl sm:text-5xl lg:text-6xl font-bold mb-4"
                style={{ color: BRAND_COLORS.deepPurple }}
              >
                Story Pros Early Supporters
              </h1>
              <p
                className="text-lg sm:text-xl mb-8 leading-relaxed"
                style={{ color: BRAND_COLORS.text }}
              >
                These families are helping build something special for children who deserve to be heard.
              </p>
              <div
                className="h-1 w-20 rounded-full mx-auto"
                style={{ backgroundColor: BRAND_COLORS.primary }}
              />
            </motion.div>
          </div>
        </section>

        {/* Supporters Grid Section */}
        <section className="py-20 px-4 sm:px-6 lg:px-8">
          <div className="max-w-6xl mx-auto">
            {isPending ? (
              <div className="text-center py-20">
                <div
                  className="inline-block animate-spin rounded-full h-12 w-12 border-b-2"
                  style={{ borderColor: BRAND_COLORS.primary }}
                />
                <p className="mt-4" style={{ color: BRAND_COLORS.text }}>
                  Loading our wonderful supporters...
                </p>
              </div>
            ) : isError ? (
              <div className="text-center py-20 space-y-6">
                <p style={{ color: "#ef4444" }}>We couldn't load our supporters just now. Please try again.</p>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <Button onClick={() => refetch()}>Try again</Button>
                  <Button variant="outline" asChild>
                    <Link to="/">Back to home</Link>
                  </Button>
                </div>
              </div>
            ) : supporterCount === 0 ? (
              <div className="text-center py-20">
                <p style={{ color: BRAND_COLORS.text }}>
                  {campaignStatus.available && campaignStatus.registration_closed
                    ? "Founding member registration is closed. Thank you to every family who helped us reach this milestone."
                    : campaignStatus.available
                      ? "No supporters yet. Be the first to join!"
                      : "Story Pros is getting ready for its next chapter. Check back for updates."}
                </p>
              </div>
            ) : (
              <div>
                <div className="text-center mb-12">
                  <p
                    className="text-5xl sm:text-6xl font-bold mb-3"
                    style={{ color: BRAND_COLORS.primary }}
                  >
                    {supporterCount}
                  </p>
                  <p
                    className="text-xl font-semibold"
                    style={{ color: BRAND_COLORS.deepPurple }}
                  >
                    founding {supporterCount === 1 ? "member" : "members"} building with us
                  </p>
                </div>

                <motion.ul
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6 }}
                  className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3"
                >
                  {supporterNames.map((name, index) => (
                    <li
                      key={`${name}-${index}`}
                      className="rounded-lg px-4 py-3 text-center text-sm font-medium"
                      style={{
                        backgroundColor: BRAND_COLORS.secondary,
                        color: BRAND_COLORS.deepPurple,
                      }}
                    >
                      {name}
                    </li>
                  ))}
                </motion.ul>

                <p
                  className="text-center text-sm mt-8"
                  style={{ color: BRAND_COLORS.text }}
                >
                  Names appear as a first name and a last initial to protect family privacy.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* CTA Section */}
        <section
          className="py-20 px-4 sm:px-6 lg:px-8"
          style={{ backgroundColor: BRAND_COLORS.secondary }}
        >
          <div className="max-w-2xl mx-auto text-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              viewport={{ once: true }}
            >
              <h2
                className="text-3xl sm:text-4xl font-bold mb-4"
                style={{ color: BRAND_COLORS.deepPurple }}
              >
                {campaignStatus.registration_closed ? "Stay in touch with Story Pros" : "Want to see your name here?"}
              </h2>
              <p
                className="text-lg mb-8"
                style={{ color: BRAND_COLORS.text }}
              >
                {campaignStatus.available && campaignStatus.registration_closed
                  ? "The founding member waitlist is closed. Sign up to hear when Story Pros officially launches."
                  : campaignStatus.available
                    ? "Join the Story Pros Launch Team and become part of a community of families helping to build something special."
                    : "Story Pros is getting ready for its next chapter. Visit the Story Pros page for updates."}
              </p>
              <Button
                onClick={() => navigate("/storypros")}
                className="inline-flex items-center gap-2 px-8 py-6 text-lg font-bold text-white rounded-lg transition-all duration-300 hover:shadow-lg"
                style={{ backgroundColor: BRAND_COLORS.primary }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = "translateY(-2px)";
                  e.currentTarget.style.boxShadow = `0 10px 30px ${BRAND_COLORS.primary}40`;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = "translateY(0)";
                  e.currentTarget.style.boxShadow = "none";
                }}
              >
                {campaignStatus.available && campaignStatus.registration_closed ? "Get launch updates" : campaignStatus.available ? "Join the Launch Team" : "Story Pros updates"}
                <ArrowRight className="w-5 h-5" />
              </Button>
            </motion.div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default EarlySupportersWall;
