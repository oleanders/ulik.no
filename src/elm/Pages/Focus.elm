module Pages.Focus exposing (Control(..), Model, Msg(..), Playback(..), init, subscriptions, update, view)

import Focus.Chords as Chords
import Focus.Ports as Audio
import Focus.Sound exposing (Sound(..), mix, variation)
import Html exposing (Html, button, div, h1, input, label, p, section, small, span, text)
import Html.Attributes as Attr exposing (attribute, class, classList, disabled, for, id, type_, value)
import Html.Events exposing (onCheck, onClick, onInput)
import Projects
import Random


type Playback
    = Idle String
    | Starting
    | Playing
    | Stopping


type alias Model =
    { playback : Playback
    , sound : Sound
    , volume : Int
    , noise : Int
    , variation : Int
    , pitch : Int
    , cursor : Chords.Cursor
    }


type Control
    = Volume
    | Noise
    | Variation
    | Pitch


type Msg
    = Toggle
    | Choose Sound
    | Change Control String
    | Seeded Random.Seed
    | AudioEvent String


init : ( Model, Cmd Msg )
init =
    ( { playback = Idle "Klar til å spille."
      , sound = Chords
      , volume = 80
      , noise = 25
      , variation = 50
      , pitch = 0
      , cursor = Chords.begin (Random.initialSeed 0)
      }
    , Random.generate Seeded Random.independentSeed
    )


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Toggle ->
            toggle model

        Choose sound ->
            configure { model | sound = sound }

        Change control raw ->
            change control raw model

        Seeded seed ->
            case model.playback of
                Idle _ ->
                    ( { model | cursor = Chords.begin seed }, Cmd.none )

                _ ->
                    ( model, Cmd.none )

        AudioEvent action ->
            onAudioEvent action model


toggle : Model -> ( Model, Cmd Msg )
toggle model =
    case model.playback of
        Idle _ ->
            ( { model | playback = Starting }, Audio.start (mix model) (sequence model) )

        Playing ->
            ( { model | playback = Stopping }, Audio.stop )

        _ ->
            ( model, Cmd.none )


sequence : Model -> Maybe Chords.Plan
sequence model =
    case model.sound of
        Chords ->
            Just (Chords.plan (variation model) model.cursor)

        Waves ->
            Nothing


change : Control -> String -> Model -> ( Model, Cmd Msg )
change control raw model =
    let
        ( low, high ) =
            limits control
    in
    case String.toInt raw of
        Nothing ->
            ( model, Cmd.none )

        Just number ->
            setLevel control (clamp low high number) model


setLevel : Control -> Int -> Model -> ( Model, Cmd Msg )
setLevel control level model =
    case control of
        Volume ->
            adjustMix { model | volume = level }

        Noise ->
            adjustMix { model | noise = level }

        Pitch ->
            adjustMix { model | pitch = level }

        Variation ->
            configure { model | variation = level }


adjustMix : Model -> ( Model, Cmd Msg )
adjustMix model =
    if active model then
        ( model, Audio.setMix (mix model) )

    else
        ( model, Cmd.none )


configure : Model -> ( Model, Cmd Msg )
configure model =
    if active model then
        ( model, Audio.configure (mix model) (sequence model) )

    else
        ( model, Cmd.none )


active : Model -> Bool
active model =
    model.playback == Starting || model.playback == Playing


onAudioEvent : String -> Model -> ( Model, Cmd Msg )
onAudioEvent action model =
    case ( model.playback, action ) of
        ( Starting, "started" ) ->
            ( { model | playback = Playing }, Cmd.none )

        ( _, "advance" ) ->
            advance model

        ( Stopping, "stopped" ) ->
            idle "Lyd stoppet." model

        ( Starting, "unsupported" ) ->
            idle "Nettleseren støtter ikke Web Audio." model

        ( _, "error" ) ->
            idle "Kunne ikke spille av lyd. Prøv igjen." model

        _ ->
            ( model, Cmd.none )


advance : Model -> ( Model, Cmd Msg )
advance model =
    if active model && model.sound == Chords then
        let
            next =
                Chords.advance (variation model) model.cursor
        in
        ( { model | cursor = next }, Audio.queue (Chords.plan (variation model) next) )

    else
        ( model, Cmd.none )


idle : String -> Model -> ( Model, Cmd Msg )
idle message model =
    ( { model | playback = Idle message, cursor = Chords.restart model.cursor }, Cmd.none )


subscriptions : Model -> Sub Msg
subscriptions _ =
    Audio.events AudioEvent


limits : Control -> ( Int, Int )
limits control =
    if control == Pitch then
        ( -12, 12 )

    else
        ( 0, 100 )


levelText : Control -> Int -> String
levelText control level =
    if control /= Pitch then
        String.fromInt level ++ " %"

    else if level == 0 then
        "Originalt"

    else
        let
            sign =
                if level > 0 then
                    "+"

                else
                    "−"

            unit =
                if abs level == 1 then
                    " halvtone"

                else
                    " halvtoner"
        in
        sign ++ String.fromInt (abs level) ++ unit


slider : Control -> String -> String -> Int -> Html Msg
slider control inputId title level =
    let
        ( low, high ) =
            limits control

        formatted =
            levelText control level

        position =
            100 * toFloat (level - low) / toFloat (high - low)

        marks =
            if control == Pitch then
                [ "+12", "+6", "0", "−6", "−12" ]

            else
                [ "100", "75", "50", "25", "0" ]
    in
    div [ class "slider" ]
        [ label [ for inputId ] [ text title ]
        , div [ class "fader", attribute "style" ("--level: " ++ String.fromFloat position ++ "%") ]
            [ div [ class "scale", attribute "aria-hidden" "true" ] (List.map (\mark -> span [] [ text mark ]) marks)
            , input
                [ id inputId
                , type_ "range"
                , Attr.min (String.fromInt low)
                , Attr.max (String.fromInt high)
                , value (String.fromInt level)
                , attribute "aria-orientation" "vertical"
                , attribute "aria-valuetext" formatted
                , onInput (Change control)
                ]
                []
            ]
        , span [ class "readout", attribute "aria-hidden" "true" ] [ text formatted ]
        ]


view : Model -> Html Msg
view model =
    let
        project =
            Projects.byId Projects.Focus

        option sound title =
            label []
                [ input [ type_ "radio", Attr.name "sound", Attr.checked (model.sound == sound), onCheck (always (Choose sound)) ] []
                , text title
                ]

        ( description, hint ) =
            case model.sound of
                Chords ->
                    ( project.description, "Mer variasjon gir hyppigere akkordskifter og tydeligere lyse toner." )

                Waves ->
                    ( "Dype toner glir inn og ut mens bruset skyller fra side til side."
                    , "Bakgrunnsstøy styrer bølgebruset. Mer variasjon gir raskere bølger og større endringer i klangen."
                    )

        playing =
            model.playback == Playing || model.playback == Stopping

        status =
            case model.playback of
                Idle message ->
                    message

                Starting ->
                    "Starter …"

                Playing ->
                    "Spiller."

                Stopping ->
                    "Stopper …"
    in
    section [ classList [ ( "focus-page terminal-panel", True ), ( "playing", playing ) ] ]
        [ div [ class "player" ]
            [ p [ class "prompt" ] [ text "$ ./fokuslyd --lokalt" ]
            , h1 [] [ text project.title ]
            , div [ class "sounds", attribute "role" "radiogroup", attribute "aria-label" "Lydbilde" ]
                [ option Chords "Akkorder", option Waves "Bølger" ]
            , p [ class "description" ] [ text description ]
            , div [ class "playback" ]
                [ button [ type_ "button", onClick Toggle, disabled (model.playback == Starting || model.playback == Stopping) ]
                    [ text
                        (if playing then
                            "Stopp lyd"

                         else
                            "Start lyd"
                        )
                    ]
                , span [ attribute "role" "status" ] [ text status ]
                ]
            ]
        , div [ class "settings", attribute "role" "group", attribute "aria-label" "Miksebord" ]
            [ slider Volume "focus-volume" "Volum" model.volume
            , slider Noise "focus-noise" "Bakgrunnsstøy" model.noise
            , slider Variation "focus-variation" "Variasjon" model.variation
            , slider Pitch "focus-pitch" "Toneleie" model.pitch
            ]
        , small [] [ text hint ]
        ]
