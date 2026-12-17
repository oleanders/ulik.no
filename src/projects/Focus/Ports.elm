port module Focus.Ports exposing (configure, events, queue, setMix, start, stop)

import Focus.Chords as Chords
import Focus.Note exposing (Note, Voice(..))
import Focus.Sound as Sound exposing (Layer, Mix)


port focusStart : Playback -> Cmd msg


port focusConfigure : { mix : Mix, sequence : Maybe Sequence } -> Cmd msg


port focusSetMix : Mix -> Cmd msg


port focusQueue : Sequence -> Cmd msg


port focusStop : () -> Cmd msg


port focusEvent : (String -> msg) -> Sub msg


type alias Playback =
    { mix : Mix
    , sequence : Maybe Sequence
    , background : Layer
    , stereo : List Layer
    , noiseSeconds : Float
    , detune : List Float
    , fade : { start : Float, stop : Float, slider : Float, crossfade : Float, swell : Float, loop : Float }
    }


type alias Sequence =
    { live : Phrase, loop : Phrase }


type alias Phrase =
    { notes : List PlayedNote, interval : Float }


type alias PlayedNote =
    { accent : Bool
    , waveform : String
    , frequency : Float
    , pan : Float
    , start : Float
    , volume : Float
    , duration : Float
    , attack : Float
    , release : Float
    , decay : Float
    }


start : Mix -> Maybe Chords.Plan -> Cmd msg
start mix plan =
    focusStart
        { mix = mix
        , sequence = Maybe.map sequence plan
        , background = Sound.background
        , stereo = Sound.stereo
        , noiseSeconds = 5
        , detune = [ -4, 4 ]
        , fade = { start = 0.25, stop = 0.035, slider = 0.045, crossfade = 0.5, swell = 0.4, loop = 0.8 }
        }


configure : Mix -> Maybe Chords.Plan -> Cmd msg
configure mix plan =
    focusConfigure { mix = mix, sequence = Maybe.map sequence plan }


setMix : Mix -> Cmd msg
setMix =
    focusSetMix


queue : Chords.Plan -> Cmd msg
queue plan =
    focusQueue (sequence plan)


stop : Cmd msg
stop =
    focusStop ()


events : (String -> msg) -> Sub msg
events =
    focusEvent


sequence : Chords.Plan -> Sequence
sequence plan =
    { live = phrase plan.live, loop = phrase plan.loop }


phrase : Chords.Phrase -> Phrase
phrase part =
    { notes = List.map playedNote part.notes, interval = part.interval }


playedNote : Note -> PlayedNote
playedNote note =
    { accent = note.voice == Accent
    , waveform = waveform note.voice
    , frequency = note.frequency
    , pan = note.pan
    , start = note.start
    , volume = note.volume
    , duration = note.duration
    , attack = note.duration * 0.22
    , release = note.duration * 0.45
    , decay = note.duration * 0.11
    }


waveform : Voice -> String
waveform voice =
    case voice of
        Harmony ->
            "sine"

        Accent ->
            "triangle"
