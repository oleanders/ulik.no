module Focus.Sound exposing (Layer, Mix, Noise, Sound(..), Swell, Tone, background, mix, stereo, variation)


type Sound
    = Chords
    | Waves


type alias Mix =
    { volume : Float
    , noise : Float
    , cents : Float
    , notes : Float
    , accents : Float
    , tones : Float
    , stereoNoise : Float
    , swells : List Swell
    }


type alias Layer =
    { swell : Swell
    , noise : Noise
    , tones : List Tone
    , pan : Float
    , cents : Float
    }


type alias Swell =
    { speed : Float, depth : Float, waveform : String }


type alias Noise =
    { filter : String, cutoff : Float, sweep : Float, level : Float, pan : Float, offset : Float }


type alias Tone =
    { frequency : Float, volume : Float, pulsing : Bool, waveform : String }


mix : { a | sound : Sound, volume : Int, noise : Int, pitch : Int, variation : Int } -> Mix
mix settings =
    { volume = 0.78 * (toFloat settings.volume / 100) ^ 1.6
    , noise = toFloat settings.noise / 25
    , cents = toFloat settings.pitch * 100
    , notes = level (settings.sound == Chords) 1
    , accents = 2 * variation settings
    , tones = level (settings.sound == Waves) 1
    , stereoNoise = level (settings.sound == Waves) 0.045
    , swells = List.map (swell (variation settings)) [ -1, 1 ]
    }


variation : { a | variation : Int } -> Float
variation settings =
    toFloat settings.variation / 100


level : Bool -> Float -> Float
level enabled volume =
    if enabled then
        volume

    else
        0


swell : Float -> Float -> Swell
swell amount side =
    { waveform = "sine"
    , speed = 0.055 + side * 0.008 + amount * 0.08
    , depth = 0.35 + amount * 0.55
    }


background : Layer
background =
    { swell = { waveform = "sine", speed = 0.075, depth = 0.011 }
    , noise = { filter = "lowpass", cutoff = 580, sweep = 0, level = 0.038, pan = 0, offset = 0 }
    , tones = []
    , pan = 0
    , cents = 0
    }


stereo : List Layer
stereo =
    [ waveChannel -1 0, waveChannel 1 2.3 ]


waveChannel : Float -> Float -> Layer
waveChannel side offset =
    { swell = { waveform = "sine", speed = 0.075, depth = 0.35 }
    , noise = { filter = "lowpass", cutoff = 1100, sweep = 800, level = 1, pan = side * 0.68, offset = offset }
    , tones =
        [ steadyTone 105 0.024
        , pulsingTone 157.5 0.018
        , pulsingTone 210 0.011
        , pulsingTone 262.5 0.006
        , pulsingTone 420 0.004
        ]
    , pan = side * 0.62
    , cents = side * 1.5
    }


steadyTone : Float -> Float -> Tone
steadyTone frequency volume =
    Tone frequency volume False "sine"


pulsingTone : Float -> Float -> Tone
pulsingTone frequency volume =
    Tone frequency volume True "sine"
