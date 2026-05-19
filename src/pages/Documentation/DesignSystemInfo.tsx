
import React from 'react';
import {
    Layout,
    Type,
    Palette,
    Box,
    Sparkles,
    Wind,
    Zap,
    Move
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { GlowingCard, PulsingDot, TypewriterText, ParticleField } from '@/components/ReactBitsAnimations';
import ShinyText from '@/components/ShinyText';

const DesignSystemInfo = () => {
    return (
        <div className="space-y-8 pb-12">
            <div>
                <div className="flex items-center gap-2 mb-2">
                    <Badge variant="outline" className="text-purple-600 border-purple-200 bg-purple-50">Playwright Clarity</Badge>
                    <Badge variant="outline">Design System</Badge>
                </div>
                <h1 className="text-4xl font-light tracking-tight text-slate-900 dark:text-white mb-4">
                    Design System
                </h1>
                <p className="text-xl text-slate-600 dark:text-slate-400 leading-relaxed font-light">
                    The design language of Playwright Clarity is defined by a modern, glassmorphic aesthetic with vibrant gradients,
                    subtle animations, and a clean, light typographic scale.
                </p>
            </div>

            <Tabs defaultValue="identity" className="w-full">
                <TabsList className="grid w-full grid-cols-4 max-w-[600px] mb-8">
                    <TabsTrigger value="identity" className="flex gap-2"><Palette className="h-4 w-4" />Identity</TabsTrigger>
                    <TabsTrigger value="components" className="flex gap-2"><Box className="h-4 w-4" />Components</TabsTrigger>
                    <TabsTrigger value="marketing" className="flex gap-2"><Sparkles className="h-4 w-4" />Marketing UI</TabsTrigger>
                    <TabsTrigger value="animations" className="flex gap-2"><Wind className="h-4 w-4" />Animations</TabsTrigger>
                </TabsList>

                {/* Visual Identity Tab */}
                <TabsContent value="identity" className="space-y-8">
                    {/* Colors */}
                    <Card>
                        <CardHeader>
                            <CardTitle>Core Palette</CardTitle>
                            <CardDescription>Primary brand colors defined in HSL.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                <div className="space-y-2">
                                    <div className="h-24 w-full rounded-2xl bg-blue-500 shadow-lg shadow-blue-500/20 flex items-center justify-center text-white font-mono text-xs">
                                        Primary
                                    </div>
                                    <div className="text-sm font-medium">Blue (Primary)</div>
                                    <div className="text-xs text-muted-foreground">hsl(217 91% 60%)</div>
                                </div>
                                <div className="space-y-2">
                                    <div className="h-24 w-full rounded-2xl bg-green-500 shadow-lg shadow-green-500/20 flex items-center justify-center text-white font-mono text-xs">
                                        Success
                                    </div>
                                    <div className="text-sm font-medium">Green (Success)</div>
                                    <div className="text-xs text-muted-foreground">hsl(142 71% 45%)</div>
                                </div>
                                <div className="space-y-2">
                                    <div className="h-24 w-full rounded-2xl bg-purple-500 shadow-lg shadow-purple-500/20 flex items-center justify-center text-white font-mono text-xs">
                                        Analytics
                                    </div>
                                    <div className="text-sm font-medium">Purple</div>
                                    <div className="text-xs text-muted-foreground">hsl(262 83% 58%)</div>
                                </div>
                                <div className="space-y-2">
                                    <div className="h-24 w-full rounded-2xl bg-slate-900 shadow-lg flex items-center justify-center text-white font-mono text-xs">
                                        Dark Base
                                    </div>
                                    <div className="text-sm font-medium">Slate 900</div>
                                    <div className="text-xs text-muted-foreground">hsl(222 47% 11%)</div>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Gradients */}
                    <Card>
                        <CardHeader>
                            <CardTitle>Gradients</CardTitle>
                            <CardDescription>Signature gradients used for backgrounds and accents.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                <div className="space-y-3">
                                    <div className="h-32 w-full rounded-2xl bg-gradient-to-br from-blue-500 to-green-500 shadow-lg"></div>
                                    <div>
                                        <div className="font-medium">Primary Gradient</div>
                                        <div className="text-xs text-muted-foreground mt-1">from-blue-500 to-green-500</div>
                                    </div>
                                </div>
                                <div className="space-y-3">
                                    <div className="h-32 w-full rounded-2xl bg-gradient-to-r from-blue-50 to-blue-100 dark:from-blue-900/20 dark:to-blue-800/20 border border-blue-200/50"></div>
                                    <div>
                                        <div className="font-medium">Subtle Background</div>
                                        <div className="text-xs text-muted-foreground mt-1">Light UI elements</div>
                                    </div>
                                </div>
                                <div className="space-y-3">
                                    <div className="h-32 w-full rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 border border-slate-700"></div>
                                    <div>
                                        <div className="font-medium">Dark Surface</div>
                                        <div className="text-xs text-muted-foreground mt-1">Card backgrounds</div>
                                    </div>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Typography */}
                    <Card>
                        <CardHeader>
                            <CardTitle>Typography</CardTitle>
                            <CardDescription>Playwright Clarity uses a custom font stack with a focus on light weights for headings.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-8">
                            <div className="space-y-4">
                                <div>
                                    <h1 className="text-5xl font-light text-slate-900 dark:text-white">Display Light</h1>
                                    <p className="text-xs text-muted-foreground mt-1">text-5xl font-light</p>
                                </div>
                                <div className="border-l-4 border-blue-500 pl-4 py-1">
                                    <p className="text-lg text-slate-600 dark:text-slate-300">
                                        The quick brown fox jumps over the lazy dog. Smart observability for the modern era.
                                    </p>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-8">
                                <div>
                                    <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">Code / Mono</h3>
                                    <div className="bg-slate-950 p-4 rounded-lg border border-slate-800">
                                        <code className="text-sm font-mono text-green-400">
                                            npx playwright test
                                        </code>
                                    </div>
                                </div>
                                <div>
                                    <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">Gradient Text</h3>
                                    <span className="text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-green-600">
                                        Playwright Clarity
                                    </span>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>

                {/* Common Components Tab */}
                <TabsContent value="components" className="space-y-8">
                    <Card>
                        <CardHeader>
                            <CardTitle>Base Elements</CardTitle>
                            <CardDescription>Fundamental building blocks.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-8">
                            {/* Buttons */}
                            <div className="space-y-4">
                                <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Buttons</h3>
                                <div className="flex flex-wrap gap-4">
                                    <Button className="bg-blue-600 hover:bg-blue-700">Primary Action</Button>
                                    <Button variant="outline" className="border-blue-200 text-blue-700 hover:bg-blue-50">Secondary</Button>
                                    <Button variant="ghost" className="hover:bg-slate-100">Ghost</Button>
                                    <Button className="bg-gradient-to-r from-blue-600 to-purple-600 border-0">Gradient</Button>
                                </div>
                            </div>

                            {/* Badges */}
                            <div className="space-y-4">
                                <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Status Indicators</h3>
                                <div className="flex flex-wrap gap-4">
                                    <div className="inline-flex items-center gap-2 bg-green-500/10 text-green-700 px-3 py-1 rounded-full text-sm font-medium border border-green-200">
                                        <PulsingDot color="emerald" size="sm" />
                                        Operational
                                    </div>
                                    <div className="inline-flex items-center gap-2 bg-blue-500/10 text-blue-700 px-3 py-1 rounded-full text-sm font-medium border border-blue-200">
                                        <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                                        Processing
                                    </div>
                                    <Badge variant="outline" className="text-slate-600">v2.4.0</Badge>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>Cards</CardTitle>
                            <CardDescription>Different card styles for different contexts.</CardDescription>
                        </CardHeader>
                        <CardContent className="grid md:grid-cols-2 gap-6">
                            {/* Standard */}
                            <div className="p-6 rounded-xl border bg-card text-card-foreground shadow-sm">
                                <h3 className="font-semibold mb-2">Standard Card</h3>
                                <p className="text-sm text-muted-foreground">Used for general content grouping in the dashboard.</p>
                            </div>

                            {/* Glassmorphism */}
                            <div className="p-6 rounded-2xl bg-white/60 dark:bg-slate-900/60 backdrop-blur-xl border border-white/20 dark:border-slate-700/50 shadow-xl">
                                <h3 className="font-semibold mb-2 text-slate-900 dark:text-white">Glassmorphism</h3>
                                <p className="text-sm text-slate-600 dark:text-slate-300">
                                    Used for high-impact areas like Landing Page and stats.
                                </p>
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>

                {/* Marketing Components Tab */}
                <TabsContent value="marketing" className="space-y-8">
                    <div className="grid md:grid-cols-2 gap-8">
                        {/* Glowing Card */}
                        <div className="space-y-4">
                            <h3 className="font-medium mb-4">Glowing Card</h3>
                            <GlowingCard className="p-8" glowColor="purple">
                                <div className="space-y-4">
                                    <div className="w-12 h-12 rounded-full bg-purple-500/10 flex items-center justify-center text-purple-500">
                                        <Sparkles className="h-6 w-6" />
                                    </div>
                                    <h4 className="text-xl font-light text-slate-900 dark:text-white">Magic Hover</h4>
                                    <p className="text-slate-600 dark:text-slate-400">
                                        Hover over this card to see the gradient border glow effect.
                                    </p>
                                </div>
                            </GlowingCard>
                        </div>

                        {/* Shiny Text */}
                        <div className="space-y-4">
                            <h3 className="font-medium mb-4">Shiny Text</h3>
                            <Card className="bg-slate-950 border-slate-800">
                                <CardContent className="flex items-center justify-center h-48">
                                    <ShinyText
                                        text="Premium Feature"
                                        className="text-3xl font-bold"
                                        speed={3}
                                    />
                                </CardContent>
                            </Card>
                        </div>

                        {/* Typewriter */}
                        <div className="space-y-4">
                            <h3 className="font-medium mb-4">Typewriter Effect</h3>
                            <Card>
                                <CardContent className="flex items-center h-32">
                                    <div className="text-2xl font-mono text-blue-600">
                                        <span className="text-slate-400">{"> "}</span>
                                        <TypewriterText text="Initializing core systems..." delay={500} />
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                </TabsContent>

                {/* Animations Tab */}
                <TabsContent value="animations" className="space-y-8">
                    <Card>
                        <CardHeader>
                            <CardTitle>Custom Keyframes</CardTitle>
                            <CardDescription>Tailwind animations defined in index.css</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
                                <div className="flex flex-col items-center gap-4">
                                    <div className="w-16 h-16 rounded-2xl bg-blue-500/20 border border-blue-500/50 flex items-center justify-center animate-float">
                                        <Move className="h-6 w-6 text-blue-600" />
                                    </div>
                                    <code className="text-xs bg-muted px-2 py-1 rounded">animate-float</code>
                                </div>

                                <div className="flex flex-col items-center gap-4">
                                    <div className="w-16 h-16 rounded-full bg-purple-500/20 border border-purple-500/50 flex items-center justify-center animate-pulse">
                                        <Zap className="h-6 w-6 text-purple-600" />
                                    </div>
                                    <code className="text-xs bg-muted px-2 py-1 rounded">animate-pulse</code>
                                </div>

                                <div className="flex flex-col items-center gap-4">
                                    <div className="relative w-16 h-16 flex items-center justify-center">
                                        <div className="absolute inset-0 bg-green-500/30 blur-xl rounded-full animate-pulse-reverse"></div>
                                        <div className="relative w-12 h-12 bg-green-500 rounded-full flex items-center justify-center text-white">
                                            <Wind className="h-6 w-6" />
                                        </div>
                                    </div>
                                    <code className="text-xs bg-muted px-2 py-1 rounded">animate-pulse-reverse</code>
                                </div>

                                <div className="flex flex-col items-center gap-4 overflow-hidden relative h-32 rounded-lg border bg-slate-900">
                                    <ParticleField particleCount={10} />
                                    <div className="z-10 mt-auto mb-2">
                                        <code className="text-xs bg-slate-800 text-white px-2 py-1 rounded">ParticleField</code>
                                    </div>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>
        </div>
    );
};

export default DesignSystemInfo;
